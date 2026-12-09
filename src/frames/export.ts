import type { Size } from '../contracts'

/** Long edge cap. Sheets are designed at most 2400x3600, so this only guards oversized frames. */
const MAX_EDGE = 4096
/** iOS Safari caps a canvas at 16,777,216 pixels. */
const MAX_AREA = 16_777_216

let maxTextureSize: number | undefined
function glMaxTextureSize(): number {
  if (maxTextureSize === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2')
      maxTextureSize = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : MAX_EDGE
    } catch {
      maxTextureSize = MAX_EDGE // no document (node tests) or no WebGL
    }
  }
  return maxTextureSize!
}

/** Output size for a frame: `requested` (by width), scaled down when it exceeds canvas, texture or area limits. */
export function fitOutputSize(frame: Size, requested?: Size): Size {
  const edge = Math.min(MAX_EDGE, glMaxTextureSize())
  const k = Math.min(
    (requested?.width ?? frame.width) / frame.width,
    edge / Math.max(frame.width, frame.height),
    Math.sqrt(MAX_AREA / (frame.width * frame.height)),
  )
  return { width: Math.round(frame.width * k), height: Math.round(frame.height * k) }
}

const pad = (n: number) => String(n).padStart(2, '0')

export const exportFileName = (d: Date) =>
  `maiscorner-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.jpg`

/** JPEG 0.92 (WebP is not supported by Safari). Marks 'export-jpeg' so tests can count exports. */
export function exportJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  performance.mark('export-jpeg')
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('exportJpeg: canvas.toBlob returned null'))), 'image/jpeg', 0.92),
  )
}
