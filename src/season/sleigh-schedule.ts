export const FIRST_PASS_MS = 3000
const GAP_MIN_MS = 45_000
const GAP_SPREAD_MS = 15_000

interface Options {
  hidden: () => boolean
  reducedMotion: boolean
  random?: () => number
}

/** Calls `fly` 3 s after start, then every 45 to 60 s. A pass is skipped while the tab is hidden. Returns a cancel function. */
export function scheduleSleigh(fly: () => void, { hidden, reducedMotion, random = Math.random }: Options): () => void {
  if (reducedMotion) return () => {}
  let timer: ReturnType<typeof setTimeout>
  const next = (ms: number) => {
    timer = setTimeout(() => {
      if (!hidden()) fly()
      next(GAP_MIN_MS + random() * GAP_SPREAD_MS)
    }, ms)
  }
  next(FIRST_PASS_MS)
  return () => clearTimeout(timer)
}
