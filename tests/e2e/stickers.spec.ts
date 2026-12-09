import { expect, test, type Page } from '@playwright/test'

/** Small PNGs so the flow skips the countdowns (the first frame without a season needs four). */
async function openReview(page: Page) {
  await page.goto('/?season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeVisible()
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 240
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#2980b9'
    ctx.fillRect(0, 0, 320, 240)
    return c.toDataURL('image/png').split(',')[1]
  })
  const files = Array.from({ length: 4 }, (_, i) => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }))
  await page.locator('input[type=file]').setInputFiles(files)
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
  await expect(page.getByLabel('Ảnh xem trước')).toBeVisible() // composed
}

async function addSticker(page: Page, name: string) {
  const tray = page.getByRole('button', { name: 'Mở khay sticker' })
  if (await tray.isVisible()) await tray.click()
  await page.getByRole('button', { name, exact: true }).click()
}

/** Placed sticker values as the layer shows them (same numbers as settings.stickers). */
const placed = (page: Page) =>
  page.locator('[data-sticker]').evaluateAll((els) =>
    els.map((el) => {
      const s = (el as HTMLElement).style
      return { x: parseFloat(s.left) / 100, y: parseFloat(s.top) / 100, scale: parseFloat(s.width) / 100, rotation: +/rotate\(([-\d.e]+)rad\)/.exec(s.transform)![1] }
    }),
  )

test('drags scales rotates and deletes with mouse', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'mouse flow runs once')
  await openReview(page)
  await addSticker(page, 'Sao vàng')
  expect(await placed(page)).toEqual([{ x: 0.5, y: 0.5, scale: 0.2, rotation: 0 }])

  const box = (await page.locator('[data-sticker]').boundingBox())!
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 20, cy + 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await placed(page))[0].x).toBeGreaterThan(0.5)
  await expect.poll(async () => (await placed(page))[0].y).toBeGreaterThan(0.5)

  const handle = (await page.getByRole('slider', { name: /phóng to/ }).boundingBox())!
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(handle.x + 120, handle.y + 10, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await placed(page))[0].scale).toBeGreaterThan(0.25)
  expect(Math.abs((await placed(page))[0].rotation)).toBeGreaterThan(0.05)

  await page.keyboard.press('Delete')
  expect(await placed(page)).toEqual([])

  await addSticker(page, 'Chuông')
  await page.locator('[data-sticker] > div').first().click()
  await page.getByRole('button', { name: 'Xoá sticker' }).click()
  expect(await placed(page)).toEqual([])

  for (let i = 0; i < 20; i++) await addSticker(page, 'Sao vàng')
  await expect(page.getByRole('status').filter({ hasText: 'Tối đa 20 sticker' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sao vàng', exact: true })).toBeDisabled()
  expect(await placed(page)).toHaveLength(20)
})

test('pinch scales and rotates on touch', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'touch flow runs once')
  await openReview(page)
  await addSticker(page, 'Sao vàng')
  const sticker = page.locator('[data-sticker]')
  await sticker.scrollIntoViewIfNeeded()
  const box = (await sticker.boundingBox())!
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
  // Fingers on the free diagonal: the corner handle (bottom right) and the x button (top left) have 44 px hit areas on a small sticker.
  const at = (d: number, a: number): [number, number][] => [
    [cx - d * Math.cos(a - Math.PI / 4), cy - d * Math.sin(a - Math.PI / 4)],
    [cx + d * Math.cos(a - Math.PI / 4), cy + d * Math.sin(a - Math.PI / 4)],
  ]
  await touch('touchStart', at(box.width / 4, 0))
  for (let i = 1; i <= 6; i++) await touch('touchMove', at((box.width / 4) * (1 + (2 * i) / 6), (Math.PI / 4) * (i / 6))) // 3x apart, turned 45 degrees
  await touch('touchEnd', [])
  await expect.poll(async () => (await placed(page))[0].scale).toBeGreaterThan(0.3)
  await expect.poll(async () => (await placed(page))[0].rotation).toBeGreaterThan(0.5)
})

test('handle resizes and rotates by touch', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'touch flow runs once')
  await openReview(page)
  await addSticker(page, 'Sao vàng')
  const sticker = page.locator('[data-sticker]')
  await sticker.scrollIntoViewIfNeeded()
  const box = (await sticker.boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
  await touch('touchStart', [[box.x + box.width / 2, box.y + box.height / 2]]) // tap selects
  await touch('touchEnd', [])
  const handle = (await page.getByRole('slider', { name: /phóng to/ }).boundingBox())!
  expect(handle.width).toBeGreaterThanOrEqual(44)
  const [hx, hy] = [handle.x + handle.width / 2, handle.y + handle.height / 2]
  await touch('touchStart', [[hx, hy]])
  for (let i = 1; i <= 5; i++) await touch('touchMove', [[hx + 12 * i, hy + 3 * i]])
  await touch('touchEnd', [])
  await expect.poll(async () => (await placed(page))[0].scale).toBeGreaterThan(0.25)
  expect(Math.abs((await placed(page))[0].rotation)).toBeGreaterThan(0.05)
})
