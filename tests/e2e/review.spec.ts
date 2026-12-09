import { expect, test, type Page } from '@playwright/test'

/** Three small colored PNGs, so the flow runs without waiting for countdowns. */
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
  await page.goto('/')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(await photos(page, 3))
  await expect(page.getByRole('button', { name: 'Xong, in ảnh' })).toBeVisible()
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
  await page.getByRole('radiogroup', { name: 'Màu ảnh' }).getByRole('radio', { name: 'Đen trắng cổ' }).click()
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
  await expect(nice).toHaveAttribute('aria-checked', 'false') // empty value: the frame prints NAUGHTY
  const beforeChoice = await sheetPixels(page)
  await nice.click()
  await expect(nice).toHaveAttribute('aria-checked', 'true')
  await expect.poll(() => sheetPixels(page)).not.toBe(beforeChoice)
})

test('retakes one slot from review', async ({ page, isMobile }) => {
  await openReview(page)
  await page.getByRole('button', { name: 'Chụp lại ô 2' }).click()
  await expect(page.getByRole('button', { name: 'Chụp lại ô 2' })).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('[data-filled="true"]')).toHaveCount(3) // the other slots are kept
  if (isMobile) return // the fake camera does not play on the iPhone project
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp( Space)?$/ }).click()
  await expect(page.getByRole('button', { name: 'Xong, in ảnh' })).toBeVisible({ timeout: 8000 })
})

test('result exports jpeg once on enter', async ({ page }) => {
  await openReview(page)
  await page.getByRole('button', { name: 'Xong, in ảnh' }).click()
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
  await expect(page.getByRole('button', { name: 'Xong, in ảnh' })).toBeInViewport()
  await noOverflow(page, laptop)
  await page.getByRole('button', { name: 'Xong, in ảnh' }).click()
  await expect(page.locator('[data-primary=true]')).toBeInViewport()
  await noOverflow(page, laptop)
})

test('?nowebgl gives basic mode', async ({ page }) => {
  await page.goto('/?nowebgl')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Màu ảnh' })).toBeVisible()
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio')).toHaveCount(1)
  await expect(page.getByRole('radio', { name: 'Phòng thật' })).toBeVisible()
})
