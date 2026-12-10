import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSettled, shootWithFlash, waitForExposure } from './flash-shot'

describe('isSettled', () => {
  it.each([
    ['too few frames', [0.5, 0.5], false],
    ['steady', [0.5, 0.505, 0.51], true],
    ['still brightening', [0.3, 0.4, 0.5], false],
    ['jumped inside the window', [0.5, 0.5, 0.56], false],
  ])('%s', (_name, brightness, expected) => {
    expect(isSettled(brightness)).toBe(expected)
  })
})

describe('waitForExposure', () => {
  afterEach(() => vi.useRealTimers())

  const fakeVideo = () => {
    let cb: VideoFrameRequestCallback | null = null
    const cancel = vi.fn(() => { cb = null })
    return {
      cancel,
      video: { requestVideoFrameCallback: (f: VideoFrameRequestCallback) => ((cb = f), 1), cancelVideoFrameCallback: cancel } as unknown as HTMLVideoElement,
      frame: (now: number, metadata: Partial<VideoFrameCallbackMetadata> = {}) => { const f = cb; cb = null; f?.(now, metadata as VideoFrameCallbackMetadata) },
    }
  }

  it('resolves settled once brightness is steady', async () => {
    const { video, frame } = fakeVideo()
    const levels = [0.3, 0.45, 0.6, 0.6, 0.601, 0.6]
    const result = waitForExposure(video, () => levels.shift()!, 0)
    for (let t = 0; t < 5; t++) frame(300 + t * 33, { captureTime: 300 + t * 33 })
    await expect(result).resolves.toBe('settled')
    expect(levels).toHaveLength(1) // stopped sampling once settled
  })

  it('does not count steady frames captured before the light', async () => {
    const { video, frame } = fakeVideo()
    const levels = [0.4, 0.4, 0.4, 0.8, 0.72, 0.7, 0.7, 0.7]
    const seen: number[] = []
    let i = 0
    const result = waitForExposure(video, () => (seen.push(levels[i]), levels[i]), 100)
    // Three unlit frames (captured before 100 ms) arrive first, then the lit ones.
    for (; i < 8; i++) frame(i * 33 + 200, { captureTime: i * 33 + (i < 3 ? 0 : 100) })
    await expect(result).resolves.toBe('settled')
    expect(seen).toEqual([0.8, 0.72, 0.7, 0.7, 0.7]) // the unlit frames were never sampled
  })

  it('without capture times, ignores the first 250 ms after the light', async () => {
    const { video, frame } = fakeVideo()
    const sample = vi.fn(() => 0.5)
    const result = waitForExposure(video, sample, 1000)
    frame(1100)
    frame(1200)
    frame(1249)
    expect(sample).not.toHaveBeenCalled()
    frame(1250)
    frame(1283)
    frame(1316)
    await expect(result).resolves.toBe('settled')
    expect(sample).toHaveBeenCalledTimes(3)
  })

  it('gives up on the clock when frames stop coming', async () => {
    vi.useFakeTimers()
    const { video, cancel } = fakeVideo()
    const result = waitForExposure(video, () => 0.5, 0, 1500)
    await vi.advanceTimersByTimeAsync(1500)
    await expect(result).resolves.toBe('timeout')
    expect(cancel).toHaveBeenCalled()
  })

  it('gives up after the timeout while frames keep changing', async () => {
    vi.useFakeTimers()
    const { video, frame } = fakeVideo()
    let b = 0.1
    const result = waitForExposure(video, () => (b += 0.1), 0, 1500)
    for (let t = 0; t < 1500; t += 100) {
      frame(t + 300, { captureTime: t + 300 })
      await vi.advanceTimersByTimeAsync(100)
    }
    await expect(result).resolves.toBe('timeout')
  })
})

describe('shootWithFlash', () => {
  it('grabs while the light is on, then turns it off', async () => {
    const log: string[] = []
    const photo = await shootWithFlash({
      lightOn: async () => { log.push('on') },
      lightOff: () => { log.push('off') },
      settle: async () => { log.push('settle') },
      grab: async () => { log.push('grab'); return 'photo' },
    })
    expect(photo).toBe('photo')
    expect(log).toEqual(['on', 'settle', 'grab', 'off'])
  })

  it('turns the light off when the grab fails', async () => {
    const log: string[] = []
    await expect(
      shootWithFlash({ lightOn: async () => {}, lightOff: () => { log.push('off') }, settle: async () => {}, grab: async () => { throw new Error('x') } }),
    ).rejects.toThrow('x')
    expect(log).toEqual(['off'])
  })
})
