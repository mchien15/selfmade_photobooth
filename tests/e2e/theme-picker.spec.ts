import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const NAMES = { gift: 'Đỏ nhung', paper: 'Kem sữa', pine: 'Xanh thông' } as const
const THEMES = ['gift', 'paper', 'pine'] as const
const html = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)
/** The circular reveal covers the page (and swallows hit tests) while it runs. */
const settled = (page: Page) => expect.poll(() => page.evaluate(() => !document.getAnimations().some((a) => (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith('::view-transition')))).toBe(true)
const swatch = (page: Page, name: string) => page.getByRole('radiogroup', { name: 'Màu giao diện' }).locator(`label[title="${name}"]`)

test('tapping a swatch re-themes the page and survives reload', async ({ page }) => {
  await page.goto('/?season=noel&theme=gift')
  for (const t of THEMES) {
    await settled(page)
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

const photo = (i: number) => ({ name: `t${i}.webp`, mimeType: 'image/webp', buffer: readFileSync(`src/season/assets/teddy-${(i % 3) + 1}.webp`) })
/** Opacity of the element times that of every ancestor: what the eye sees (toBeVisible ignores opacity). */
const seen = (loc: Locator) => loc.evaluate((el) => { let o = 1; for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o })

async function toResult(page: Page, theme: string) {
  await page.goto(`/?season=noel&theme=${theme}`)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  await page.locator('input[type=file]').setInputFiles([0, 1, 2].map(photo))
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
}

for (const theme of THEMES) {
  test(`${theme} result shows composing text, error and retry at full opacity`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = function () {} }) // compose never finishes
    await toResult(page, theme)
    const status = page.getByRole('status').filter({ hasText: 'Đang ghép ảnh' })
    await expect(status).toBeVisible()
    expect(await seen(status)).toBe(1)
  })
  test(`${theme} result error and retry button are not faded out`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null) } })
    await toResult(page, theme)
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15000 })
    expect(await seen(page.getByRole('alert'))).toBe(1)
    expect(await seen(page.getByRole('alert').getByRole('button', { name: 'Thử lại' }))).toBe(1)
  })
}

test('switching paper to gift never shows the strip before its picture', async ({ page }) => {
  await page.goto('/?season=noel&theme=paper')
  await expect(page.locator('.strip-wrap canvas')).toBeVisible()
  await page.evaluate(() => {
    const w = window as unknown as { emptyShown: boolean }
    w.emptyShown = false
    new MutationObserver(() => {
      const wrap = document.querySelector('.strip-wrap')
      if (wrap?.hasAttribute('data-ready') && !wrap.querySelector('canvas')) w.emptyShown = true
    }).observe(document.body, { subtree: true, childList: true, attributes: true })
  })
  await swatch(page, NAMES.gift).click()
  await expect(page.locator('main.scene')).toHaveAttribute('data-theme', 'gift')
  await expect(page.locator('.strip-wrap canvas')).toBeVisible({ timeout: 10000 })
  await expect.poll(() => page.locator('.strip-wrap').evaluate((e) => e.hasAttribute('data-ready'))).toBe(true)
  expect(await page.evaluate(() => (window as unknown as { emptyShown: boolean }).emptyShown)).toBe(false)
})

test('strip still shows when the sample photos fail to load', async ({ page }) => {
  await page.route('**/teddy-*.webp', (r) => r.abort())
  await page.goto('/?season=noel&theme=gift')
  await expect.poll(() => page.locator('.strip-wrap').evaluate((e) => e.hasAttribute('data-ready')), { timeout: 10000 }).toBe(true)
})

test('saved theme is on <html> before the app starts', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mai-theme', 'pine'))
  await page.route('**/{src/main.tsx,assets/index-*.js}*', async (r) => {
    await new Promise((res) => setTimeout(res, 1500))
    await r.continue()
  })
  await page.goto('/?season=noel', { waitUntil: 'commit' })
  await page.waitForFunction(() => !!document.documentElement.lastElementChild)
  expect(await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, mounted: !!document.querySelector('#root > *') }))).toEqual({ theme: 'pine', mounted: false })
})

test.describe('invitation', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough'))
  const group = (page: Page) => page.getByRole('radiogroup', { name: 'Màu giao diện' })

  test('plays by default on a fresh visit', async ({ page }) => {
    await page.goto('/?season=noel&theme=gift')
    await expect(group(page)).toHaveAttribute('data-play', 'true', { timeout: 8000 })
  })

  /** Flags any moment the loop plays: `data-play` appears once per play (1.2 s after the strip is drawn), too short to sample. */
  const watchPlay = (page: Page) =>
    page.addInitScript(() => {
      const w = window as unknown as { played: boolean }
      w.played = false
      new MutationObserver((m) => m.some((r) => (r.target as Element).hasAttribute?.('data-play')) && (w.played = true)).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-play'] })
    })
  const neverPlays = async (page: Page) => {
    await page.waitForSelector('.strip-wrap[data-ready]')
    await page.waitForTimeout(2500)
    expect(await page.evaluate(() => (window as unknown as { played: boolean }).played)).toBe(false)
  }

  test('stops after a tap and stays stopped after reload', async ({ page }) => {
    await page.goto('/?season=noel&theme=gift')
    await swatch(page, NAMES.paper).click()
    expect(await page.evaluate(() => localStorage.getItem('mai-theme-hint-seen'))).toBe('1')
    await page.mouse.move(0, 0)
    await watchPlay(page)
    await page.reload()
    await neverPlays(page)
  })

  test('does not loop under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await watchPlay(page)
    await page.goto('/?season=noel&theme=gift')
    await neverPlays(page)
  })

  test('pauses while keyboard focus stays in the picker', async ({ page }) => {
    await watchPlay(page)
    await page.goto('/?season=noel&theme=gift')
    await page.locator('input[value=gift]').focus()
    await swatch(page, NAMES.pine).hover() // the pointer comes and goes while focus stays
    await page.mouse.move(700, 400)
    await neverPlays(page)
  })
})

test('two quick arrow-key theme changes do not crash the tab', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  let crashed = false
  page.on('crash', () => (crashed = true))
  await page.goto('/?season=noel&theme=gift')
  await page.locator('input[value=gift]').focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(250) // inside the 650 ms reveal
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => html(page)).toBe('pine')
  await page.waitForTimeout(1000)
  expect(crashed).toBe(false)
  expect(errors).toEqual([])
})
