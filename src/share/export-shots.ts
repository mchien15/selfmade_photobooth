// Each photo ever taken, as its own JPEG with the final look (backdrop, colour, smoothing, glow, mirror); no frame, no stickers.
import { type BackdropDef, type CapturedShot, type FrameDef, type ImagePipeline, type SessionSettings, type Size } from '../contracts'
import { exportFileName } from '../frames/export'
import { slotAspect } from '../frames/frames'
import { renderShotPhoto } from '../frames/compose'
import { drawParticleSnapshot } from '../particles/particle-field'
import type { DiscardedShot } from '../session/capture-session'
import { zipStore } from './zip'

const LONG_EDGE = 1600

// Not exportJpeg: its 'export-jpeg' mark counts strip exports.
const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toJpeg: canvas.toBlob returned null'))), 'image/jpeg', 0.92))

/** Full-size JPEG of a bitmap, so a discarded photo does not keep ~48 MB of decoded pixels. */
export async function bitmapToJpeg(bitmap: ImageBitmap): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
  try {
    return await toJpeg(canvas)
  } finally {
    canvas.width = 0
  }
}

interface ExportContext {
  frame: FrameDef
  settings: SessionSettings
  backdrop: BackdropDef | null
  pipeline: ImagePipeline
}

/** Own slot aspect when stored, else the current frame's slot. Long edge LONG_EDGE. */
export function shotExportSize(shot: CapturedShot, frame: FrameDef): Size {
  const aspect = shot.slotAspect ?? slotAspect(frame, shot.shotIndex)
  return aspect >= 1 ? { width: LONG_EDGE, height: Math.round(LONG_EDGE / aspect) } : { width: Math.round(LONG_EDGE * aspect), height: LONG_EDGE }
}

async function exportShot(shot: CapturedShot, { frame, settings, backdrop, pipeline }: ExportContext): Promise<Blob> {
  const size = shotExportSize(shot, frame)
  const aspect = size.width / size.height
  const photo = await renderShotPhoto(shot, size, aspect, { settings, pipeline, backdrop })
  if (shot.particles) drawParticleSnapshot(photo.getContext('2d')!, size, shot.particles, 'front')
  try {
    return await toJpeg(photo)
  } finally {
    photo.width = 0 // iOS canvas memory is small: free each canvas before the next photo
  }
}

/** One file per photo, kept first then discarded, one at a time to keep memory flat. */
export async function exportAllShots(kept: CapturedShot[], discarded: DiscardedShot[], context: ExportContext, cancelled: () => boolean): Promise<{ name: string; blob: Blob }[]> {
  const files: { name: string; blob: Blob }[] = []
  for (const shot of [...kept, ...discarded]) {
    if (cancelled()) break
    const bitmap = shot.image instanceof Blob ? await createImageBitmap(shot.image) : null
    try {
      const blob = await exportShot({ ...shot, image: bitmap ?? (shot.image as ImageBitmap) }, context)
      files.push({ name: `photo-${String(files.length + 1).padStart(2, '0')}.jpg`, blob })
    } finally {
      bitmap?.close()
    }
  }
  return files
}

/** ZIP name matches the strip export: photobooth-YYYYMMDD-HHMMSS.zip */
export const zipFileName = (d: Date) => exportFileName(d).replace(/\.jpg$/, '.zip')

export async function zipShots(files: { name: string; blob: Blob }[]): Promise<Blob> {
  return zipStore(await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.blob.arrayBuffer()) }))))
}
