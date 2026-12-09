// Stub, owned by Phase 03: plain 2D canvas, no color, no smoothing, no backdrop blend.
import type { ImagePipeline, PipelineInput, Size } from '../contracts'

function drawInput(ctx: CanvasRenderingContext2D, input: PipelineInput, size: Size) {
  const { crop, mirror, source } = input
  ctx.save()
  if (mirror) {
    ctx.translate(size.width, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, size.width, size.height)
  ctx.restore()
}

function resize(canvas: HTMLCanvasElement, size: Size) {
  if (canvas.width !== size.width) canvas.width = size.width
  if (canvas.height !== size.height) canvas.height = size.height
}

export function createPipeline(): ImagePipeline {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  return {
    canvas,
    mode: 'basic',
    draw(input, size) {
      resize(canvas, size)
      drawInput(ctx, input, size)
    },
    exportImage(input, size) {
      const out = document.createElement('canvas')
      resize(out, size)
      drawInput(out.getContext('2d')!, input, size)
      return out
    },
    dispose() {},
  }
}
