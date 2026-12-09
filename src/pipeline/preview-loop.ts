// Stub, owned by Phase 03 (Phase 07 calls it). Draws each frame via the pipeline; no particles yet.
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

/** Returns a stop function. */
export function startPreviewLoop({ pipeline, getInput, size }: PreviewLoopOptions): () => void {
  let id = requestAnimationFrame(function tick() {
    pipeline.draw(getInput(), size)
    id = requestAnimationFrame(tick)
  })
  return () => cancelAnimationFrame(id)
}
