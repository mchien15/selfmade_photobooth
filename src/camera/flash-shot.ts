/** Brightness (0-1) may move less than this over the last SETTLE_FRAMES frames to count as settled: about 2%. */
const SETTLE_DELTA = 0.02
const SETTLE_FRAMES = 3
/** Give up waiting for auto-exposure after this long and shoot anyway. */
export const GIVE_UP_MS = 1500

export function isSettled(brightness: number[]): boolean {
  if (brightness.length < SETTLE_FRAMES) return false
  const last = brightness.slice(-SETTLE_FRAMES)
  return Math.max(...last) - Math.min(...last) < SETTLE_DELTA
}

/** Frames captured less than this long after the light came on may predate it. Used only when the browser gives no capture time. */
const LATENCY_MS = 250
/** No frame for this long (track ended, video paused, tab hidden): stop waiting. */
const STALL_MS = 400

/**
 * Resolves once frame brightness stops changing (auto-exposure caught up with the light), or 'timeout' after `giveUpMs` on the wall clock.
 * `since` is performance.now() when the light was on screen. Frames captured before it are not counted: a camera delivers frames 100-250 ms late, so they are unlit.
 */
export function waitForExposure(video: HTMLVideoElement, sample: () => number | null, since: number, giveUpMs = GIVE_UP_MS): Promise<'settled' | 'timeout'> {
  if (!video.requestVideoFrameCallback) return new Promise((resolve) => setTimeout(() => resolve('timeout'), LATENCY_MS + 150))
  return new Promise((resolve) => {
    const seen: number[] = []
    let id = 0
    let giveUp: ReturnType<typeof setTimeout>
    let stall: ReturnType<typeof setTimeout>
    const done = (result: 'settled' | 'timeout') => {
      clearTimeout(giveUp)
      clearTimeout(stall)
      video.cancelVideoFrameCallback(id)
      resolve(result)
    }
    const armStall = () => {
      clearTimeout(stall)
      stall = setTimeout(() => done('timeout'), STALL_MS)
    }
    const onFrame: VideoFrameRequestCallback = (now, metadata) => {
      armStall()
      // Not expectedDisplayTime: that is when the frame will be shown, which says nothing about when it was captured.
      const lit = metadata.captureTime !== undefined ? metadata.captureTime >= since : now >= since + LATENCY_MS
      if (lit) {
        const b = sample()
        if (b !== null) seen.push(b)
        if (isSettled(seen)) return done('settled')
      }
      id = video.requestVideoFrameCallback(onFrame)
    }
    giveUp = setTimeout(() => done('timeout'), giveUpMs)
    armStall()
    id = video.requestVideoFrameCallback(onFrame)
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
