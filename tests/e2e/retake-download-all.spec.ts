import { readFileSync } from 'node:fs'
import { expectCountdownSeen, forgetCountdown, recordCountdown } from './countdown-seen'
import { expect, test, type Page } from '@playwright/test'

/** Small colored PNGs for the slots the test does not shoot. */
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

test.skip(({ isMobile }) => isMobile, 'the fake camera does not play on the iPhone project')

// Two real 3 s countdowns, software WebGL and a download: 20 to 30 s on the 2-core CI runner, so the default 30 s had no margin.
test.beforeEach(() => test.slow())

test('retaken photo is still in the download-all zip', async ({ page }) => {
  await recordCountdown(page)
  await page.goto('/?season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp$/ }).click()

  // The shot freezes with two buttons; the viewport still fits them.
  const retake = page.getByRole('button', { name: 'Chụp lại', exact: true })
  const keep = page.getByRole('button', { name: 'Chụp tiếp', exact: true })
  await expect(keep).toBeFocused({ timeout: 20_000 })
  await expect(retake).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)

  await retake.click()
  await page.keyboard.press('Escape') // cancelled: the same two buttons come back
  await expect(keep).toBeVisible()
  await retake.click() // countdown again for the same slot
  await expect(keep).toBeFocused({ timeout: 20_000 })
  await expect(page.getByText('Ảnh 1/4')).toBeVisible()
  await forgetCountdown(page)
  await keep.click() // keeps it and starts the next countdown
  await expectCountdownSeen(page, '3')
  await page.keyboard.press('Escape')
  await page.locator('input[type=file]').setInputFiles(await photos(page, 3)) // fills slots 2 to 4
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()

  // 4 kept + 1 retaken photo.
  const button = page.getByRole('button', { name: 'Tải riêng 5 tấm' })
  await expect(button).toBeEnabled({ timeout: 15000 })
  const download = page.waitForEvent('download')
  await button.click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^maiscorner-\d{8}-\d{6}\.zip$/)
  const zip = readFileSync(await file.path())
  expect(zip.readUInt32LE(0)).toBe(0x04034b50)
  expect(zip.readUInt16LE(zip.length - 12)).toBe(5)
})

test('new set empties the discarded list', async ({ page }) => {
  await page.goto('/?season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await page.locator('input[type=file]').setInputFiles(await photos(page, 4))
  await page.getByRole('button', { name: 'Chụp lại tấm 1' }).click()
  await page.locator('input[type=file]').setInputFiles(await photos(page, 1)) // replaces slot 1: 1 discarded
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('button', { name: 'Tải riêng 5 tấm' })).toBeEnabled({ timeout: 15000 })
  await page.getByRole('button', { name: 'Chụp lại từ đầu' }).click()
  await page.locator('input[type=file]').setInputFiles(await photos(page, 4))
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('button', { name: 'Tải riêng 4 tấm' })).toBeEnabled({ timeout: 15000 })
})
