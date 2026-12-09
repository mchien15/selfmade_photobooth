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

test('noel accent paints the shutter button burgundy', async ({ page }) => {
  await openCapture(page)
  await expect(page.getByRole('button', { name: /^Chụp/ })).toHaveCSS('background-color', 'rgb(107, 26, 30)')
  await openCapture(page, '?season=none')
  await expect(page.getByRole('button', { name: /^Chụp/ })).not.toHaveCSS('background-color', 'rgb(107, 26, 30)')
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
  await expect(page.locator('[data-season-sparkle]')).toBeVisible({ timeout: 6000 })
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('reduced motion stops season animations', async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await page.goto('/?season=noel')
    const snow = page.locator('[data-season-snow]')
    const frame = () => snow.evaluate((c: HTMLCanvasElement) => c.toDataURL())
    const blank = () => snow.evaluate((c: HTMLCanvasElement) => Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }).toDataURL())
    // The canvas is painted in an effect: wait for it, then check it stays still over a few frames.
    await expect.poll(async () => (await frame()) !== (await blank())).toBe(true)
    const first = await frame()
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
    expect(await frame()).toBe(first)

    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
    await shoot(page)
    await expect(page.locator('.flash')).toBeAttached({ timeout: 6000 })
    await expect(page.locator('[data-season-sparkle]')).toHaveCount(0)
  })
})
