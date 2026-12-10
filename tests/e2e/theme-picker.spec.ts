import { expect, test, type Page } from '@playwright/test'

const NAMES = { gift: 'Đỏ nhung', paper: 'Kem sữa', pine: 'Xanh thông' } as const
const THEMES = ['gift', 'paper', 'pine'] as const
const html = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)
const swatch = (page: Page, name: string) => page.getByRole('radiogroup', { name: 'Màu giao diện' }).locator(`label[title="${name}"]`)

test('tapping a swatch re-themes the page and survives reload', async ({ page }) => {
  await page.goto('/?season=noel&theme=gift')
  for (const t of THEMES) {
    const label = swatch(page, NAMES[t])
    // A real tap lands on this swatch, not on decor or another layer.
    const hit = await label.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return top?.closest('label')?.querySelector('input')?.value
    })
    expect(hit).toBe(t)
    await label.click()
    await expect.poll(() => html(page)).toBe(t)
    await expect(page.locator('main.scene')).toHaveAttribute('data-theme', t)
    await expect(page.getByRole('radio', { name: NAMES[t] })).toBeChecked()
  }
  await page.goto('/?season=noel') // no ?theme: the saved choice decides
  await expect.poll(() => html(page)).toBe('pine')
})

test('compact picker on capture switches the theme', async ({ page }) => {
  await page.goto('/?season=noel&theme=gift')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.locator('header [role=radiogroup]')).toBeVisible()
  await swatch(page, NAMES.paper).click()
  await expect.poll(() => html(page)).toBe('paper')
  await expect(page.locator('main[data-theme]')).toHaveAttribute('data-theme', 'paper')
})

test('strip stays hidden until the sample picture is drawn', async ({ page }) => {
  await page.route('**/teddy-*.webp', async (route) => {
    await new Promise((r) => setTimeout(r, 2500))
    await route.continue()
  })
  for (const t of THEMES) {
    await page.goto(`/?season=noel&theme=${t}`)
    const wrap = page.locator('.strip-wrap')
    await expect(wrap).toBeAttached()
    expect(await wrap.locator('canvas').count()).toBe(0)
    expect(await wrap.evaluate((e) => getComputedStyle(e).opacity)).toBe('0')
    await expect(wrap.locator('canvas')).toBeVisible({ timeout: 10000 })
    await expect.poll(() => wrap.evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
  }
})
