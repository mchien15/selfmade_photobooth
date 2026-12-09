import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_PASS_MS, scheduleSleigh } from './sleigh-schedule'

describe('scheduleSleigh', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const run = (o: { hidden?: () => boolean; reducedMotion?: boolean; random?: () => number } = {}) => {
    const fly = vi.fn()
    const stop = scheduleSleigh(fly, { hidden: () => false, reducedMotion: false, random: () => 0, ...o })
    return { fly, stop }
  }

  it('flies at 3 s, then every 45 to 60 s', () => {
    const { fly } = run({ random: () => 0 })
    vi.advanceTimersByTime(FIRST_PASS_MS - 1)
    expect(fly).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fly).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(44_999)
    expect(fly).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(fly).toHaveBeenCalledTimes(2)
    const late = run({ random: () => 0.999 })
    vi.advanceTimersByTime(FIRST_PASS_MS + 59_984)
    expect(late.fly).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(late.fly).toHaveBeenCalledTimes(2)
  })

  it('skips a pass while the tab is hidden', () => {
    let hidden = true
    const { fly } = run({ hidden: () => hidden })
    vi.advanceTimersByTime(FIRST_PASS_MS)
    expect(fly).not.toHaveBeenCalled()
    hidden = false
    vi.advanceTimersByTime(45_000)
    expect(fly).toHaveBeenCalledTimes(1)
  })

  it('never flies under reduced motion', () => {
    const { fly } = run({ reducedMotion: true })
    vi.advanceTimersByTime(200_000)
    expect(fly).not.toHaveBeenCalled()
  })

  it('stops when cancelled', () => {
    const { fly, stop } = run()
    stop()
    vi.advanceTimersByTime(200_000)
    expect(fly).not.toHaveBeenCalled()
  })
})
