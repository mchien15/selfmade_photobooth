import { expect, test } from '@playwright/test'

const THEMES = ['gift', 'paper', 'pine'] as const
const SIZES = [[390, 664], [390, 844], [1440, 800]] as const
const IG = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0 (iPhone14,5; iOS 18_0; vi_VN; vi; scale=3.00; 1170x2532)'

type Box = { x: number; y: number; width: number; height: number }
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const luminance = (c: number[]) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test.describe('in-app browser screen', () => {
  test.use({ userAgent: IG })

  for (const theme of THEMES) {
    for (const [w, h] of SIZES) {
      test(`noel ${theme} ${w}x${h} controls fit, clear of decor, readable`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h })
        await page.goto(`/?season=noel&theme=${theme}`)
        const controls = [page.getByRole('link', { name: 'Mở bằng Safari' }), page.getByRole('button', { name: 'Copy link' }), page.locator('[data-photo-upload]')]
        await expect(page.getByRole('heading', { name: 'Mở bằng trình duyệt' })).toBeVisible()
        const boxes: Box[] = []
        for (const c of controls) {
          const b = await c.boundingBox()
          expect(b).not.toBeNull()
          expect(b!.x).toBeGreaterThanOrEqual(0)
          expect(b!.y).toBeGreaterThanOrEqual(0)
          expect(b!.x + b!.width).toBeLessThanOrEqual(w)
          expect(b!.y + b!.height).toBeLessThanOrEqual(h)
          boxes.push(b!)
        }
        // One atomic read; a zero-size rect is decor hidden on this size.
        const decor = await page.locator('.deco').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height).map(({ x, y, width, height }) => ({ x, y, width, height })))
        for (const db of decor) for (const b of boxes) expect(overlap(db, b), JSON.stringify({ db, b })).toBe(false)
        const colors = await page.evaluate(() => {
          const rgb = (s: string) => s.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number)
          const cs = (sel: string) => getComputedStyle(document.querySelector(sel)!)
          const msg = cs('.inapp-msg')
          return { page: rgb(cs('.scene').backgroundColor), ink: rgb(msg.color), opacity: Number(msg.opacity), pill: { fg: rgb(cs('.scene-cta').color), bg: rgb(cs('.scene-cta').backgroundColor) }, upload: rgb(cs('.inapp-upload').color), copy: rgb(cs('.inapp-copy').color) }
        })
        const msg = colors.ink.map((v, i) => v * colors.opacity + colors.page[i] * (1 - colors.opacity))
        expect(contrast(msg, colors.page), 'message').toBeGreaterThanOrEqual(4.5)
        expect(contrast(colors.pill.fg, colors.pill.bg), 'pill').toBeGreaterThanOrEqual(4.5)
        expect(contrast(colors.upload, colors.page), 'upload').toBeGreaterThanOrEqual(4.5)
        expect(contrast(colors.copy, colors.page), 'copy').toBeGreaterThanOrEqual(4.5)
      })
    }
  }

  test('out of season keeps the plain screen', async ({ page }) => {
    await page.goto('/?season=none')
    await expect(page.getByRole('heading', { name: 'Mở bằng trình duyệt' })).toBeVisible()
    await expect(page.locator('.scene')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Mở bằng Safari' })).toHaveClass(/bg-accent/)
  })
})
