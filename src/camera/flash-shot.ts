/** Brightness (0-1) may move less than this over the last SETTLE_FRAMES frames to count as settled: about 2%. */
const SETTLE_DELTA = 0.02
const SETTLE_FRAMES = 3
/** Give up waiting for auto-exposure after this long and shoot anyway. */
const GIVE_UP_MS = 1500

export function isSettled(brightness: number[]): boolean {
  if (brightness.length < SETTLE_FRAMES) return false
  const last = brightness.slice(-SETTLE_FRAMES)
  return Math.max(...last) - Math.min(...last) < SETTLE_DELTA
}

/** Resolves once frame brightness stops changing (auto-exposure caught up with the light), or 'timeout' after `giveUpMs`. */
export function waitForExposure(video: HTMLVideoElement, sample: () => number | null, giveUpMs = GIVE_UP_MS): Promise<'settled' | 'timeout'> {
  if (!video.requestVideoFrameCallback) return new Promise((resolve) => setTimeout(() => resolve('timeout'), 400))
  return new Promise((resolve) => {
    const seen: number[] = []
    let start = -1
    const onFrame: VideoFrameRequestCallback = (now) => {
      if (start < 0) start = now
      const b = sample()
      if (b !== null) seen.push(b)
      if (isSettled(seen)) return resolve('settled')
      if (now - start >= giveUpMs) return resolve('timeout')
      video.requestVideoFrameCallback(onFrame)
    }
    video.requestVideoFrameCallback(onFrame)
  })
}

/** Light on, wait for exposure, grab while it is still on, then light off (also when the grab throws). */
export async function shootWithFlash<T>({ lightOn, lightOff, settle, grab }: { lightOn: () => Promise<void>; lightOff: () => void; settle: () => Promise<unknown>; grab: () => Promise<T> }): Promise<T> {
  try {
    await lightOn()
    await settle()
    return await grab()
  } finally {
    lightOff()
  }
}
