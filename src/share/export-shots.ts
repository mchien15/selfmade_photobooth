// Each photo ever taken, as its own JPEG with the final look (backdrop, colour, smoothing, glow, mirror); no frame, no stickers.
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { NO_BACKDROP, type BackdropDef, type CapturedShot, type FrameDef, type ImagePipeline, type SessionSettings, type Size } from '../contracts'
import { exportFileName } from '../frames/export'
import { slotAspect } from '../frames/frames'
import { coverCrop } from '../lib/crop'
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

async function exportShot(shot: CapturedShot, { frame, settings, backdrop, pipeline }: ExportContext): Promise<Blob> {
  const aspect = slotAspect(frame, shot.shotIndex)
  const size: Size = aspect >= 1 ? { width: LONG_EDGE, height: Math.round(LONG_EDGE / aspect) } : { width: Math.round(LONG_EDGE * aspect), height: LONG_EDGE }
  const cached = backdrop && backdrop.id !== NO_BACKDROP ? await paintBackdrop(backdrop, size) : null
  // paintBackdrop's canvas is cached and shared with the preview: draw on a copy.
  let layer: HTMLCanvasElement | null = null
  if (cached) {
    layer = document.createElement('canvas')
    layer.width = size.width
    layer.height = size.height
    const lctx = layer.getContext('2d')!
    lctx.drawImage(cached, 0, 0)
    if (shot.particles) drawParticleSnapshot(lctx, size, shot.particles, 'back')
  }
  const source = { width: shot.image.width, height: shot.image.height }
  const photo = pipeline.exportImage(
    { source: shot.image, sourceSize: source, crop: coverCrop(source, aspect), mirror: shot.mirror, presetId: settings.presetId, smoothing: settings.smoothing, personMask: shot.mask, backdrop: layer, glow: settings.glow },
    size,
  )
  if (shot.particles) drawParticleSnapshot(photo.getContext('2d')!, size, shot.particles, 'front')
  try {
    return await toJpeg(photo)
  } finally {
    photo.width = 0 // iOS canvas memory is small: free each canvas before the next photo
    if (layer) layer.width = 0
  }
}

/** One file per photo, kept first then discarded, one at a time to keep memory flat. */
export async function exportAllShots(kept: CapturedShot[], discarded: DiscardedShot[], context: ExportContext): Promise<{ name: string; blob: Blob }[]> {
  const files: { name: string; blob: Blob }[] = []
  for (const shot of [...kept, ...discarded]) {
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
