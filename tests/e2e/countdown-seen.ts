import { expect, type Page } from '@playwright/test'

declare global {
  interface Window {
    __countdownSeen: string[]
  }
}

/** Records every non-empty countdown text: each digit lasts 1 s, which a slow CI runner can skip between polls. Call before the page opens. */
export async function recordCountdown(page: Page) {
  await page.addInitScript(() => {
    window.__countdownSeen = []
    new MutationObserver(() => {
      const text = document.querySelector('[aria-live=assertive]')?.textContent?.trim()
      if (text) window.__countdownSeen.push(text)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
}

/** Forget what was seen, right before the action that starts the next countdown. */
export const forgetCountdown = (page: Page) => page.evaluate(() => void (window.__countdownSeen = []))

/** A given digit, or any countdown at all. */
export const expectCountdownSeen = (page: Page, text?: string) =>
  text ? expect.poll(() => page.evaluate(() => window.__countdownSeen)).toContain(text) : expect.poll(() => page.evaluate(() => window.__countdownSeen.length)).toBeGreaterThan(0)
