import type { ImagePipeline, ParticleField, PipelineInput, Size } from '../contracts'

export interface PreviewLoopOptions {
  video: HTMLVideoElement
  pipeline: ImagePipeline
  /** Canvas stacked on pipeline.canvas for front particles. */
  overlay: HTMLCanvasElement
  particles: ParticleField | null
  /** Read each frame. `backdrop` is the static canvas from paintBackdrop; the loop adds back particles. */
  getInput: () => PipelineInput
  size: Size
  onSmoothingDeferred?: () => void
}

const MEASURE_MS = 2000
const MAX_DRAW_MS = 50 // under 20 fps of pipeline throughput

/**
 * Per frame: step particles, paint back particles on a copy of the backdrop, run the pipeline, paint front particles on the overlay.
 * If pipeline.draw averages over 50 ms during the first 2 s (the camera's own fps does not count), the preview stops smoothing (exports still smooth) and onSmoothingDeferred fires once.
 * Returns a stop function.
 */
export function startPreviewLoop({ video, pipeline, overlay, particles, getInput, size, onSmoothingDeferred }: PreviewLoopOptions): () => void {
  let layer: HTMLCanvasElement | null = null
  let startMs = -1
  let frames = 0
  let drawMs = 0
  let measured = false
  let deferred = false
  let cancel = () => {}

  const schedule = () => {
    if (video.requestVideoFrameCallback) {
      const id = video.requestVideoFrameCallback(frame)
      cancel = () => video.cancelVideoFrameCallback(id)
    } else {
      const id = requestAnimationFrame(frame)
      cancel = () => cancelAnimationFrame(id)
    }
  }

  const frame = (now: number) => {
    schedule()
    if (startMs < 0) startMs = now
    frames++
    if (!measured && now - startMs >= MEASURE_MS) {
      measured = true
      if (drawMs / (frames - 1) > MAX_DRAW_MS) {
        deferred = true
        onSmoothingDeferred?.()
      }
    }

    const input = getInput()
    particles?.step(now)
    let backdrop = input.backdrop
    if (particles && backdrop) {
      layer ??= document.createElement('canvas')
      layer.width = backdrop.width
      layer.height = backdrop.height
      const ctx = layer.getContext('2d')!
      ctx.drawImage(backdrop, 0, 0)
      particles.draw(ctx, { width: layer.width, height: layer.height }, 'back')
      backdrop = layer
    }
    const t0 = performance.now()
    pipeline.draw({ ...input, backdrop, smoothing: deferred ? 0 : input.smoothing }, size)
    if (!measured) drawMs += performance.now() - t0

    if (overlay.width !== size.width) overlay.width = size.width
    if (overlay.height !== size.height) overlay.height = size.height
    const octx = overlay.getContext('2d')!
    octx.clearRect(0, 0, size.width, size.height)
    particles?.draw(octx, size, 'front')
  }

  schedule()
  return () => cancel()
}
