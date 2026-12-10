import { expectCountdownSeen, forgetCountdown, recordCountdown } from './countdown-seen'
import { expect, test, type Page } from '@playwright/test'

async function openCapture(page: Page, query = '') {
  await recordCountdown(page)
  await page.goto(`/?season=none${query}`)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp$/ })).toBeEnabled()
}

async function fourPhotos(page: Page) {
  const urls = await page.evaluate(() =>
    [0, 1, 2, 3].map(() => {
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 240
      c.getContext('2d')!.fillRect(0, 0, 320, 240)
      return c.toDataURL('image/png')
    }),
  )
  return urls.map((u, i) => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }))
}

const topButtonAt = (page: Page, x: number, y: number) => page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('button')?.textContent?.trim(), [x, y])
const centre = async (page: Page, name: RegExp | string) => {
  const box = (await page.getByRole('button', { name }).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
const countdownText = (page: Page) => page.locator('[aria-live=assertive]')
const checkedFrame = (page: Page) => page.getByRole('radiogroup', { name: 'Khung' }).locator('input').evaluateAll((els) => els.findIndex((e) => (e as HTMLInputElement).checked))

test.describe('phone shutter', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone layout')

  test('tapping the shutter starts the countdown, not a frame card', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 640 })
    await openCapture(page)
    const before = await checkedFrame(page)
    const { x, y } = await centre(page, /^Chụp$/)
    expect(await topButtonAt(page, x, y)).toBe('Chụp')
    await forgetCountdown(page)
    await page.touchscreen.tap(x, y)
    await expectCountdownSeen(page)
    expect(await checkedFrame(page)).toBe(before)
  })

  test('Chụp tiếp is not covered by a card', async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: 390, height: 640 })
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp$/ }).click()
    await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toBeEnabled({ timeout: 10_000 })
    const { x, y } = await centre(page, 'Chụp tiếp')
    expect(await topButtonAt(page, x, y)).toBe('Chụp tiếp')
  })

  test('dock is a full-width layered bar with flip on the right', async ({ page }) => {
    await openCapture(page)
    const dock = page.getByRole('group', { name: 'Điều khiển máy ảnh' })
    const box = (await dock.boundingBox())!
    expect(box.x).toBe(0)
    expect(box.width).toBe(390)
    expect(box.y + box.height).toBe(844)
    const css = await dock.evaluate((e) => {
      const s = getComputedStyle(e)
      return { bg: s.backgroundColor, border: s.borderTopWidth, position: s.position }
    })
    expect(css.bg).toMatch(/^rgb\(/) // opaque: rgba() would mean see-through
    expect(css.border).toBe('1px')
    const shutter = (await page.getByRole('button', { name: /^Chụp$/ }).boundingBox())!
    const flip = (await dock.getByRole('button', { name: 'Lật ảnh' }).boundingBox())!
    expect(Math.abs(shutter.x + shutter.width / 2 - 195)).toBeLessThan(2)
    expect(flip.x).toBeGreaterThan(shutter.x + shutter.width)
    // Scrolled to the end, the last card row ends above the dock.
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const cards = (await page.getByRole('radiogroup', { name: 'Khung' }).boundingBox())!
    expect(cards.y + cards.height).toBeLessThanOrEqual(box.y + 0.5)
  })

  test('dock keeps a quiet outline where the last shot will show', async ({ page }) => {
    await openCapture(page)
    const left = page.getByRole('group', { name: 'Điều khiển máy ảnh' }).locator('> div').first()
    await expect(left).toHaveAttribute('aria-hidden', 'true')
    const box = (await left.locator('> span').boundingBox())!
    expect(box.height).toBeGreaterThan(40)
    expect(await left.locator('> span').evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('1px')
  })

  test('shutter becomes a stop button during the countdown', async ({ page }) => {
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).tap()
    await forgetCountdown(page)
    await page.getByRole('button', { name: /^Chụp$/ }).tap()
    await expectCountdownSeen(page)
    const { x, y } = await centre(page, 'Dừng đếm')
    await page.touchscreen.tap(x, y)
    await expect(countdownText(page)).toHaveText('')
    await page.waitForTimeout(3500)
    await expect(page.locator('[data-filled="true"]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Chụp$/ })).toBeEnabled()
  })

  test('review has the same solid dock and the last card clears it', async ({ page }) => {
    await openCapture(page)
    await page.locator('input[type=file]').setInputFiles(await fourPhotos(page))
    await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
    const box = (await page.getByRole('button', { name: 'Xong, lưu ảnh' }).locator('xpath=ancestor::div[contains(@class,"dock")]').boundingBox())!
    expect([box.x, box.width, box.y + box.height]).toEqual([0, 390, 844])
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const last = page.getByRole('button', { name: /^Chụp lại tấm/ }).last()
    const { x, y } = await centre(page, /^Chụp lại tấm 4$/)
    expect(await topButtonAt(page, x, y)).toBeDefined()
    expect(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('button')?.getAttribute('aria-label'), [x, y])).toBe('Chụp lại tấm 4')
    expect((await last.boundingBox())!.y + (await last.boundingBox())!.height).toBeLessThanOrEqual(box.y)
  })

  test('deciding on a shot leaves no empty panel', async ({ page }) => {
    test.slow()
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp$/ }).click()
    await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toBeEnabled({ timeout: 10_000 })
    expect(await page.locator('aside').boundingBox()).toBeNull()
  })

  test('chip row fades at the edge and scrolls its last chip fully into view', async ({ page }) => {
    // Two cameras add the picker chip, so the row is wider than the phone.
    await page.addInitScript(() => {
      const real = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices)
      navigator.mediaDevices.enumerateDevices = async () => [
        ...(await real()).filter((d) => d.kind !== 'videoinput'),
        ...['Front Camera', 'Back Camera'].map((label, i) => ({ kind: 'videoinput', deviceId: `cam${i}`, label, groupId: '', toJSON: () => ({}) }) as MediaDeviceInfo),
      ]
    })
    await openCapture(page)
    const row = page.getByText('Đèn flash', { exact: true }).locator('xpath=ancestor::div[contains(@class,"overflow-x-auto")][1]')
    const fade = () => row.evaluate((e) => getComputedStyle(e).maskImage)
    expect(await fade()).not.toBe('none')
    await row.evaluate((e) => { e.scrollLeft = e.scrollWidth })
    await expect.poll(fade).toBe('none')
    const rowBox = (await row.boundingBox())!
    const last = row.locator('> :last-child')
    const box = (await last.boundingBox())!
    expect(rowBox.x + rowBox.width - (box.x + box.width)).toBeGreaterThanOrEqual(12)
    const inLast = await last.evaluate((e) => {
      const r = e.getBoundingClientRect()
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    expect(inLast).toBe(true)
  })

  test('flip button toggles mirror', async ({ page }) => {
    await openCapture(page)
    const flip = page.getByRole('group', { name: 'Điều khiển máy ảnh' }).getByRole('button', { name: 'Lật ảnh' })
    await expect(flip).toHaveAttribute('aria-pressed', 'true')
    await flip.tap()
    await expect(flip).toHaveAttribute('aria-pressed', 'false')
  })
})

test('laptop shutter row stays in the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'laptop layout')
  await openCapture(page)
  const dock = page.getByRole('group', { name: 'Điều khiển máy ảnh' })
  expect(await dock.evaluate((e) => getComputedStyle(e).position)).not.toBe('fixed')
})

test('tapping an empty slot starts nothing', async ({ page }) => {
  await openCapture(page)
  await expect(page.getByRole('button', { name: /^Tấm \d/ })).toHaveCount(0)
  await page.locator('[aria-label="Ảnh đã chụp"]:visible > li').nth(1).click()
  await page.waitForTimeout(400)
  await expect(countdownText(page)).toHaveText('')
  await expect(page.getByRole('button', { name: /^Chụp$/ })).toBeEnabled()
})

test('step label follows the screen, not the tab', async ({ page, isMobile }) => {
  await openCapture(page)
  const current = page.locator('[aria-current=step]:visible')
  await expect(current).toContainText('Chụp ảnh')
  if (isMobile) await expect(current).toHaveText('Bước 1/3 · Chụp ảnh')
  await page.getByRole('radio', { name: 'Phông', exact: true }).click()
  await expect(current).toContainText('Chụp ảnh')
  await page.getByRole('radio', { name: 'Màu ảnh', exact: true }).click()
  await expect(current).toContainText('Chụp ảnh')
  await page.locator('input[type=file]').setInputFiles(await fourPhotos(page))
  await expect(current).toContainText('Chỉnh ảnh')
  if (isMobile) await expect(current).toHaveText('Bước 2/3 · Chỉnh ảnh')
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(current).toContainText('Lưu ảnh')
  if (isMobile) await expect(current).toHaveText('Bước 3/3 · Lưu ảnh')
})

test('browser back goes one screen back and keeps the shots', async ({ page }) => {
  await openCapture(page)
  await page.locator('input[type=file]').setInputFiles(await fourPhotos(page))
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('button', { name: /Chụp lại từ đầu/ })).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Chụp$/ })).toBeVisible()
  await expect(page.locator('[data-filled="true"]:visible')).toHaveCount(4)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Bắt đầu chụp' })).toBeVisible()
})

test('Chỉnh lại ảnh link goes back one screen', async ({ page }) => {
  await openCapture(page)
  await page.locator('input[type=file]').setInputFiles(await fourPhotos(page))
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await page.getByRole('button', { name: /Chỉnh lại ảnh/ }).click()
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Chụp$/ })).toBeVisible()
})

async function toReview(page: Page) {
  await openCapture(page)
  await page.locator('input[type=file]').setInputFiles(await fourPhotos(page))
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
}
const shutter = (page: Page) => page.getByRole('button', { name: /^Chụp$/ })
const start = (page: Page) => page.getByRole('button', { name: 'Bắt đầu chụp' })

test.describe('history stays in step with the screens', () => {
  test('retake from review, then back', async ({ page }) => {
    await toReview(page)
    await page.getByRole('button', { name: 'Chụp lại tấm 2' }).click()
    await page.getByRole('button', { name: 'Xong' }).click()
    await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
    await page.goBack()
    await expect(shutter(page)).toBeVisible()
    await page.goBack()
    await expect(start(page)).toBeVisible()
  })

  test('new set from review or result, then one back reaches start', async ({ page }) => {
    await toReview(page)
    await page.getByRole('button', { name: /Chụp lại từ đầu/ }).click()
    await expect(shutter(page)).toBeVisible()
    await page.goBack()
    await expect(start(page)).toBeVisible()
    await start(page).click()
    await page.locator('input[type=file]').setInputFiles(await fourPhotos(page))
    await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
    await page.getByRole('button', { name: /Chụp lại từ đầu/ }).click()
    await expect(shutter(page)).toBeVisible()
    await page.goBack()
    await expect(start(page)).toBeVisible()
  })

  test('reload on review opens start and starts no camera', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __gum: number }
      w.__gum = 0
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = (c) => (w.__gum++, original(c))
    })
    await toReview(page)
    await page.reload()
    await expect(start(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => history.state?.i)).toBe(0)
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => (window as unknown as { __gum: number }).__gum)).toBe(0)
    await page.goBack() // leaves the app: there is no dead entry to step through
    await page.waitForTimeout(500)
    expect(page.url()).toBe('about:blank')
  })

  test('forward after backing out of result reaches review again', async ({ page }) => {
    await toReview(page)
    await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
    await expect(page.getByRole('button', { name: /Chụp lại từ đầu/ })).toBeVisible()
    for (let i = 0; i < 3; i++) await page.goBack()
    await expect(start(page)).toBeVisible()
    await page.goForward()
    await page.goForward()
    await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
  })
})

test.describe('history inside an in-app browser', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo' })
  test.skip(({ isMobile }) => !isMobile, 'phone only')
  const historyState = (page: Page) => page.evaluate(() => history.state)

  async function toResult(page: Page) {
    await page.goto('/?season=none')
    await page.locator('input[type=file]').first().setInputFiles(await fourPhotos(page))
    await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
    await expect(page.getByRole('button', { name: /Chụp lại từ đầu/ })).toBeVisible()
  }

  test('new set then a partial upload stays on the page', async ({ page }) => {
    await toResult(page)
    await page.getByRole('button', { name: /Chụp lại từ đầu/ }).click()
    await page.locator('input[type=file]').first().setInputFiles((await fourPhotos(page)).slice(0, 1))
    await page.waitForTimeout(1000)
    expect(page.url()).toContain('localhost')
    await expect.poll(() => historyState(page)).toEqual({ view: 'capture', i: 0 })
  })

  test('forward onto a leftover entry stays on the page', async ({ page }) => {
    await toResult(page)
    await page.getByRole('button', { name: /Chụp lại từ đầu/ }).click()
    await page.locator('input[type=file]').first().setInputFiles((await fourPhotos(page)).slice(0, 1))
    await expect.poll(() => historyState(page)).toEqual({ view: 'capture', i: 0 })
    await page.goForward()
    await page.waitForTimeout(800)
    expect(page.url()).toContain('localhost')
    await expect.poll(() => historyState(page)).toEqual({ view: 'capture', i: 0 })
  })

  test('reload keeps the in-app screen and writes no start entry', async ({ page }) => {
    await toResult(page)
    await page.reload()
    await expect(page.locator('input[type=file]').first()).toBeAttached()
    await expect(page.getByRole('button', { name: 'Bắt đầu chụp' })).toHaveCount(0)
    await expect.poll(() => historyState(page)).toBeNull()
  })
})
