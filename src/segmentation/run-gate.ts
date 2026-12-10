/** Preview inference runs at most this often: more only burns battery on a phone. */
export const PREVIEW_RUNS_PER_SECOND = 15

interface GateOptions {
  minIntervalMs?: number
  now?: () => number
  isHidden?: () => boolean
}

/** Decides when the preview may start a run: not too often, not while paused (shot being taken), not in a hidden tab. */
export function createRunGate({ minIntervalMs = 1000 / PREVIEW_RUNS_PER_SECOND, now = () => performance.now(), isHidden = () => document.hidden }: GateOptions = {}) {
  let lastStart = -Infinity
  let pauses = 0
  return {
    /** True (and the interval restarts) when a run may start now. */
    tryStart(): boolean {
      const t = now()
      if (pauses > 0 || isHidden() || t - lastStart < minIntervalMs) return false
      lastStart = t
      return true
    },
    /** Blocks starts until the returned function is called. Pauses stack; lifting one twice does nothing. */
    pause(): () => void {
      pauses++
      let lifted = false
      return () => {
        if (!lifted) pauses--
        lifted = true
      }
    },
  }
}
