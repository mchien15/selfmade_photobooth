import { describe, expect, it } from 'vitest'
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
  const fakeVideo = () => {
    let cb: VideoFrameRequestCallback | null = null
    return {
      video: { requestVideoFrameCallback: (f: VideoFrameRequestCallback) => ((cb = f), 1), cancelVideoFrameCallback: () => { cb = null } } as unknown as HTMLVideoElement,
      frame: (now: number) => { const f = cb; cb = null; f?.(now, {} as VideoFrameCallbackMetadata) },
    }
  }

  it('resolves settled once brightness is steady', async () => {
    const { video, frame } = fakeVideo()
    const levels = [0.3, 0.45, 0.6, 0.6, 0.601, 0.6]
    const result = waitForExposure(video, () => levels.shift()!)
    for (let t = 0; t < 6; t++) frame(t * 33)
    await expect(result).resolves.toBe('settled')
    expect(levels).toHaveLength(1) // stopped sampling once settled
  })

  it('gives up after the timeout', async () => {
    const { video, frame } = fakeVideo()
    let b = 0.1
    const result = waitForExposure(video, () => (b += 0.1), 1500)
    frame(0)
    frame(800)
    frame(1600)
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
