import { expect, test } from '@playwright/test'

test('frame prints sit whole inside their stage with no badge on the art', async ({ page }) => {
  test.slow() // thumbnails draw one at a time; 18 to 26 s on CI, the 30 s default is too tight
  await page.goto('/?season=noel&theme=gift')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  const cards = page.getByRole('radiogroup', { name: 'Khung' }).locator('label')
  const count = await cards.count()
  expect(count).toBeGreaterThan(3)
  // Thumbnails draw one at a time: check the first three plus the widest and the tallest print.
  const aspects = await cards.evaluateAll((l) => l.map((e) => Number(e.querySelector<HTMLElement>('[style*="--print"]')!.style.getPropertyValue('--print'))))
  const widest = aspects.indexOf(Math.max(...aspects))
  const tallest = aspects.indexOf(Math.min(...aspects))
  for (const i of new Set([0, 1, 2, widest, tallest])) {
    const card = cards.nth(i)
    await card.scrollIntoViewIfNeeded()
    const img = card.locator('img')
    await expect(img).toBeVisible({ timeout: 30_000 })
    await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0)
    const m = await img.evaluate((e: HTMLImageElement) => {
      const print = e.getBoundingClientRect()
      const stage = e.parentElement!.getBoundingClientRect()
      return { print, stage, natural: e.naturalWidth / e.naturalHeight }
    })
    const { print, stage } = m
    // whole print inside the stage with a visible margin, centred, not stretched
    expect(print.left - stage.left).toBeGreaterThan(stage.width * 0.08)
    expect(stage.right - print.right).toBeGreaterThan(stage.width * 0.08)
    expect(print.top - stage.top).toBeGreaterThan(stage.height * 0.08)
    expect(stage.bottom - print.bottom).toBeGreaterThan(stage.height * 0.08)
    expect(print.width / print.height).toBeCloseTo(m.natural, 1)
    // the shot count is text under the name, not a mark over the art
    expect(await card.locator('span:has(> img) > :not(img)').count()).toBe(0)
    await expect(card).toContainText(/\d tấm/)
    // the name and count are not cut off or covered (the card's own radio overlay is fine)
    await page.evaluate(() => { document.scrollingElement!.scrollTop = 1e6 })
    for (const sel of ['span.line-clamp-2', 'span.text-xs']) {
      const covered = await card.locator(sel).evaluate((e) => {
        const r = e.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return !hit || !e.closest('label')!.contains(hit)
      })
      expect(covered, sel).toBe(false)
    }
  }
})
