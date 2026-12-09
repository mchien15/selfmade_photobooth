import { expect, test, type Page } from '@playwright/test'

/** Small colored PNGs so review and result open without waiting for countdowns. */
async function photos(page: Page, count: number) {
  const urls = await page.evaluate((n) => Array.from({ length: n }, (_, i) => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 240
    const ctx = c.getContext('2d')!
    ctx.fillStyle = ['#c0392b', '#2980b9', '#27ae60'][i % 3]
    ctx.fillRect(0, 0, 320, 240)
    return c.toDataURL('image/png')
  }), count)
  return urls.map((u, i) => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }))
}

test('screens have no console errors or sideways scroll', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`) })
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))

  const checkScreen = async (name: string) => {
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }))
    if (sw > iw) problems.push(`${name}: scrollWidth ${sw} > viewport ${iw}`)
  }

  await page.goto('/?season=none')
  await expect(page.getByRole('button', { name: 'Bắt đầu chụp' })).toBeVisible()
  await checkScreen('start')

  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  await checkScreen('capture')

  await page.locator('input[type=file]').setInputFiles(await photos(page, 4))
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
  await expect(page.locator('canvas[aria-label="Ảnh xem trước"]')).toBeVisible()
  await checkScreen('review')

  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 15_000 })
  await checkScreen('result')

  await page.goto('/debug')
  await expect(page.locator('[data-debug-section]').first()).toBeVisible()
  await checkScreen('debug')

  expect(problems).toEqual([])
})
