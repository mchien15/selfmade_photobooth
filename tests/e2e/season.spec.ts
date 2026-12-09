import { expect, test, type Page } from '@playwright/test'

async function openCapture(page: Page, search = '?season=noel') {
  await page.goto(`/${search}`)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
}

/** Count of non-transparent pixels on the preview's 2D overlay canvas. */
const snowPixels = (page: Page) =>
  page.evaluate(() => {
    for (const c of document.querySelectorAll<HTMLCanvasElement>('.preview-frame canvas')) {
      const ctx = c.getContext('2d')
      if (!ctx) continue
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++
      return n
    }
    return -1
  })

test('snow toggle turns preview snow on and off', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  const toggle = page.getByRole('button', { name: 'Tuyết' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => snowPixels(page)).toBeGreaterThan(0)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => snowPixels(page)).toBe(0)
})

test('noel season decorates the preview, other seasons do not', async ({ page }) => {
  await openCapture(page)
  await expect(page.locator('[data-season-preview]')).toHaveCount(1)
  await openCapture(page, '?season=none')
  await expect(page.locator('[data-season-preview]')).toHaveCount(0)
})

async function shoot(page: Page) {
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp/ }).click()
}

test('sparkle shows on shot when motion allowed', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  await shoot(page)
  await expect(page.locator('[data-season-sparkle]')).toBeVisible({ timeout: 8000 })
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  for (const theme of ['gift', 'paper', 'pine']) {
    test(`reduced motion stops ${theme} start animations and snow`, async ({ page }, info) => {
      test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
      await page.goto(`/?season=noel&theme=${theme}`)
      await expect(page.locator('[data-season-snow] > *').first()).toBeAttached()
      const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)
      expect(await running()).toBe(0)
      // Bokeh discs stay faint without their drift animation.
      for (const disc of await page.locator('.bokeh').all()) expect(Number(await disc.evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(0.4)
      // Snow is still: the same flake box over a few frames.
      const flake = page.locator('[data-season-snow] > *').first()
      const first = await flake.boundingBox()
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
      expect(await flake.boundingBox()).toEqual(first)
    })
  }

  test('reduced motion stops season animations on capture and sparkle', async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await page.goto('/?season=noel&theme=paper')
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
    const seasonRunning = () =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && (a.effect as KeyframeEffect | null)?.target?.closest('[data-season-preview], [data-season-snow], .garland-wire, .garland-glow')).length)
    expect(await seasonRunning()).toBe(0)
    await shoot(page)
    await expect(page.locator('.flash')).toBeAttached({ timeout: 8000 })
    await expect(page.locator('[data-season-sparkle]')).toHaveCount(0)
  })
})

test('garland hides on start and shows on later steps', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await page.goto('/?season=noel')
  await expect(page.getByRole('button', { name: 'Bắt đầu chụp' })).toBeVisible()
  await expect(page.locator('.garland-wire')).toHaveCount(0)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  await expect(page.locator('.garland-wire')).toHaveCount(1)
})

test('noel capture starts on the cream strip frame', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  await expect(page.getByRole('radiogroup', { name: 'Khung' }).getByRole('radio', { checked: true })).toHaveAccessibleName(/Dải kem/)
})
