import { describe, expect, it, vi } from 'vitest'
import type { ImagePipeline, ParticleField, PipelineInput } from '../contracts'
import { startPreviewLoop } from './preview-loop'

const baseInput = { smoothing: 60, backdrop: null } as unknown as PipelineInput

/** Fake clock: the video fires frame callbacks at a fixed interval until `endMs`. */
function run(frameIntervalMs: number, endMs: number, particles: ParticleField | null = null, drawMs = 1) {
  let clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  let pending = null as ((now: number) => void) | null
  const video = { requestVideoFrameCallback: (cb: (now: number) => void) => ((pending = cb), 1), cancelVideoFrameCallback: () => (pending = null) }
  const smoothings: number[] = []
  const pipeline = { draw: (input: PipelineInput) => { clock += drawMs; smoothings.push(input.smoothing) } } as unknown as ImagePipeline
  const ctx = { clearRect: vi.fn() }
  const overlay = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement
  const onSmoothingDeferred = vi.fn()
  const stop = startPreviewLoop({ video: video as unknown as HTMLVideoElement, pipeline, overlay, particles, getInput: () => baseInput, size: { width: 4, height: 4 }, onSmoothingDeferred })
  for (let now = 0; now <= endMs && pending; now += frameIntervalMs) pending(now)
  return { smoothings, onSmoothingDeferred, stop, ctx, isPending: () => pending !== null }
}

describe('startPreviewLoop', () => {
  it('preview loop defers smoothing when draw is slow', () => {
    const slow = run(16, 4000, null, 60) // fast camera, slow GPU
    expect(slow.onSmoothingDeferred).toHaveBeenCalledTimes(1)
    expect(slow.smoothings[0]).toBe(60)
    expect(slow.smoothings.at(-1)).toBe(0)

    const fast = run(16, 4000, null, 5)
    expect(fast.onSmoothingDeferred).not.toHaveBeenCalled()
    expect(new Set(fast.smoothings)).toEqual(new Set([60]))

    const slowCamera = run(80, 4000, null, 5) // 12.5 fps camera, fast GPU: keep smoothing
    expect(slowCamera.onSmoothingDeferred).not.toHaveBeenCalled()
  })

  it('steps particles with the frame time and draws front layer on overlay', () => {
    const particles = { step: vi.fn(), draw: vi.fn(), snapshot: vi.fn() }
    const { ctx } = run(16, 32, particles)
    expect(particles.step.mock.calls.map((c) => c[0])).toEqual([0, 16, 32])
    expect(particles.draw).toHaveBeenCalledWith(ctx, { width: 4, height: 4 }, 'front')
  })

  it('stop cancels the next frame', () => {
    const { stop, isPending } = run(16, 16)
    expect(isPending()).toBe(true)
    stop()
    expect(isPending()).toBe(false)
  })
})
