import type { Page } from '@playwright/test'

/** Runs the app's 1 s countdown ticks in 150 ms, for tests whose subject is not the countdown. */
export async function fastCountdown(page: Page) {
  await page.addInitScript(() => {
    const real = window.setTimeout.bind(window)
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => real(fn, ms === 1000 ? 150 : ms, ...args)) as typeof window.setTimeout
  })
}
