import { expect, test, type Page } from '@playwright/test'
import { fastCountdown } from './fast-countdown'

/** Small colored PNGs (the first frame needs four), so the flow runs without waiting for countdowns. */
async function photos(page: Page, count: number) {
  const urls = await page.evaluate((n) => {
    return Array.from({ length: n }, (_, i) => {
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 240
      const ctx = c.getContext('2d')!
      ctx.fillStyle = ['#c0392b', '#2980b9', '#27ae60'][i % 3]
      ctx.fillRect(0, 0, 320, 240)
      ctx.fillStyle = '#fff'
      ctx.fillRect(100, 60, 120, 120)
      return c.toDataURL('image/png')
    })
  }, count)
  return urls.map((u, i) => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }))
}

async function openReview(page: Page) {
  await page.goto('/?season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(await photos(page, 4))
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
}

const sheetPixels = (page: Page) => page.locator('canvas[aria-label="Ảnh xem trước"]').evaluate((c: HTMLCanvasElement) => c.toDataURL())

async function noOverflow(page: Page, laptop: boolean) {
  const { sw, iw, sh, ih } = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight,
  }))
  expect(sw).toBeLessThanOrEqual(iw)
  if (laptop) expect(sh).toBeLessThanOrEqual(ih)
}

test('review offers only frames with same shot count', async ({ page }) => {
  await page.goto('/debug?review')
  const frames = page.getByRole('radiogroup', { name: 'Khung' })
  await expect(frames.getByRole('radio', { name: /Khung A/ })).toBeVisible()
  await expect(frames.getByRole('radio', { name: /Khung B/ })).toBeVisible()
  await expect(frames.getByRole('radio', { name: /Khung C/ })).toHaveCount(0)

  await expect(page.locator('canvas[aria-label="Ảnh xem trước"]')).toBeVisible()
  const before = await sheetPixels(page)
  await page.getByRole('radiogroup', { name: 'Màu ảnh' }).getByRole('radio', { name: 'Đen trắng cổ điển' }).click()
  await expect.poll(() => sheetPixels(page), { timeout: 1000 }).not.toBe(before)
})

test('editing a field updates the preview', async ({ page }) => {
  await page.goto('/debug?review')
  const canvas = page.locator('canvas[aria-label="Ảnh xem trước"]')
  await expect(canvas).toBeVisible()
  const before = await sheetPixels(page)
  const name = page.getByLabel('Tên')
  await name.fill('Mina')
  await expect.poll(() => sheetPixels(page)).not.toBe(before)
  await name.fill('')
  await name.pressSequentially('abcdefghijklmnop')
  await expect(name).toHaveValue('abcdefghij')

  await page.getByRole('radio', { name: /Khung B/ }).click()
  const nice = page.getByRole('radio', { name: 'NICE' })
  await expect(nice).not.toBeChecked() // empty value: the frame prints NAUGHTY
  const beforeChoice = await sheetPixels(page)
  await nice.click()
  await expect(nice).toBeChecked()
  await expect.poll(() => sheetPixels(page)).not.toBe(beforeChoice)
})

test('retakes one slot from review', async ({ page, isMobile }) => {
  await fastCountdown(page)
  await openReview(page)
  await page.getByRole('button', { name: 'Chụp lại tấm 2' }).click()
  await expect(page.getByRole('button', { name: 'Chụp lại tấm 2' })).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('[data-filled="true"]')).toHaveCount(4) // the other slots are kept
  await expect(page.getByRole('button', { name: 'Chụp lại', exact: true })).toBeVisible() // the old photo waits for a decision
  await page.locator('input[type=file]').setInputFiles((await photos(page, 1)).slice(0, 1)) // upload replaces the retaken slot
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
  await page.getByRole('button', { name: 'Chụp lại tấm 2' }).click()
  if (isMobile) return // the fake camera does not play on the iPhone project
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: 'Chụp lại', exact: true }).click()
  await page.getByRole('button', { name: 'Xong', exact: true }).click({ timeout: 20_000 }) // the shot freezes until confirmed
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
})

test('result exports jpeg once on enter', async ({ page }) => {
  await openReview(page)
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  const save = page.locator('[data-primary=true]')
  await expect(save).toBeVisible()
  await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible()
  for (let i = 0; i < 3; i++) {
    const download = page.waitForEvent('download').catch(() => null)
    await save.click()
    await download
  }
  expect(await page.evaluate(() => performance.getEntriesByName('export-jpeg').length)).toBe(1)
})

test('review and result fit at three sizes', async ({ page }, info) => {
  const laptop = info.project.name !== 'iphone'
  await openReview(page)
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeInViewport()
  await expect(page.locator('[aria-current=step]:visible')).toContainText('Chỉnh ảnh')
  await noOverflow(page, laptop)
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.locator('[data-primary=true]')).toBeInViewport()
  await expect(page.locator('[aria-current=step]:visible')).toContainText('Lưu ảnh')
  await noOverflow(page, laptop)
})

test('?nowebgl gives basic mode', async ({ page }) => {
  await page.goto('/?nowebgl&season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await page.getByRole('radio', { name: 'Màu ảnh', exact: true }).click()
  await expect(page.getByRole('radiogroup', { name: 'Màu ảnh' })).toBeVisible()
  await expect(page.getByRole('slider')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Phông', exact: true }).click()
  await expect(page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio')).toHaveCount(1)
  await expect(page.getByRole('radio', { name: 'Nền thật' })).toBeVisible()
})

test.describe('in-app browser', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo' })
  test('new set returns to the upload screen', async ({ page }) => {
    await page.goto('/?season=none')
    await page.locator('input[type=file]').setInputFiles(await photos(page, 4))
    await page.getByRole('button', { name: 'Chụp lại từ đầu' }).click()
    await expect(page.getByRole('heading', { name: 'Mở bằng trình duyệt' })).toBeVisible()
  })
})
