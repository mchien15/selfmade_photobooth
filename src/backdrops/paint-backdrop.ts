// Stub, owned by Phase 04: paints the backdrop only (no particles). Null for "real room".
import { NO_BACKDROP, type BackdropDef, type Size } from '../contracts'

export async function paintBackdrop(backdrop: BackdropDef | null, size: Size): Promise<HTMLCanvasElement | null> {
  if (!backdrop || backdrop.id === NO_BACKDROP) return null
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  await backdrop.paint(canvas.getContext('2d')!, size)
  return canvas
}

export function clearBackdropCache(): void {}
