import { expect, test, type Page } from '@playwright/test'

const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'

async function openCapture(page: Page) {
  await page.goto('/?season=none') // base frame first, so shot counts do not depend on today's date
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
}

test.describe('asks camera only after start click', () => {
  test.skip(({ isMobile }) => isMobile, 'Mac tip is covered on the laptop projects')
  test.use({ userAgent: MAC_UA })

  test('camera request and Reactions tip', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __gum: number }
      w.__gum = 0
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = (c) => (w.__gum++, original(c))
    })
    const calls = () => page.evaluate(() => (window as unknown as { __gum: number }).__gum)
    await page.goto('/?season=none')
    expect(await calls()).toBe(0)
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await expect.poll(calls).toBeGreaterThan(0)

    const tip = page.getByRole('dialog', { name: 'Mẹo trước khi chụp' })
    await expect(tip).toBeVisible()
    await expect(tip).toContainText('Reactions')
    await tip.getByRole('button', { name: 'Đã hiểu' }).click()
    await expect(tip).toBeHidden()
    await page.reload()
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
    await expect(tip).toBeHidden()
  })
})

test('captures all shots with keyboard only', async ({ page }, info) => {
  // Waits for five real 3 s countdowns; ~5 s each on the software-WebGL CI runner, so the default 30 s is too tight.
  test.slow()
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.locator('body').click({ position: { x: 1, y: 1 } })
  const filled = page.locator('[data-filled="true"]')
  // Exact name: filled strip slots are named "Chụp lại ô N". An empty countdown text is not "ready" (count 0 is still busy); an enabled shutter is.
  const shutter = page.getByRole('button', { name: /^Chụp( Space)?$/ })
  const pressWhenReady = async (key: string) => {
    await expect(shutter).toBeEnabled()
    await page.keyboard.press(key)
  }

  await pressWhenReady('Space')
  await expect(page.locator('[aria-live=assertive]')).toContainText('3')
  await page.keyboard.press('Escape')
  await expect(page.locator('[aria-live=assertive]')).toHaveText('')
  await expect(filled).toHaveCount(0)

  // After each shot the photo freezes and waits: Space = Chụp tiếp (keeps it, starts the next countdown), R = Chụp lại.
  const decision = page.getByRole('button', { name: /^(Chụp tiếp|Xong)$/ })
  await pressWhenReady('Space')
  await expect(decision).toBeFocused({ timeout: 8000 })
  await expect(filled).toHaveCount(1)
  await expect(page.getByText('Ảnh 1/4')).toBeVisible() // nothing advances on its own
  await page.keyboard.press('Space') // Chụp tiếp
  await expect(decision).toBeFocused({ timeout: 8000 })
  await expect(filled).toHaveCount(2)

  // R retakes the frozen shot: a countdown starts, the slot count stays 2 and the new shot freezes again.
  await page.keyboard.press('r')
  await expect(page.locator('[aria-live=assertive]')).toContainText('3')
  await expect(decision).toBeFocused({ timeout: 8000 })
  await expect(filled).toHaveCount(2)

  await page.keyboard.press('Space')
  await expect(decision).toBeFocused({ timeout: 8000 })
  await expect(filled).toHaveCount(3)
  await page.keyboard.press('Space') // the default frame (classic-strip) takes 4 shots
  await expect(page.getByRole('button', { name: 'Xong', exact: true })).toBeFocused({ timeout: 8000 })
  await page.keyboard.press('Space') // Xong: no auto-advance, so review opens only now
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
})

test('Space shoots after a picker, pill or toggle has focus', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  const countdown = page.locator('[aria-live=assertive]')
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.keyboard.press('Space')
  await expect(countdown).toContainText('3')
  await page.keyboard.press('Escape')
  await expect(countdown).toHaveText('')
  const mirror = page.getByRole('checkbox', { name: 'Lật gương' })
  const before = await mirror.isChecked()
  await mirror.click()
  await page.keyboard.press('Space')
  await expect(countdown).toContainText('3')
  await expect(mirror).toBeChecked({ checked: !before }) // only the click toggled it
})

test('typing in a field does not trigger shortcuts', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  await page.evaluate(() => {
    const input = document.createElement('input')
    input.id = 'probe'
    document.body.append(input)
  })
  await page.locator('#probe').focus()
  await page.keyboard.type('r ')
  await expect(page.locator('[aria-live=assertive]')).toHaveText('')
})

test('capture screen fits at three sizes', async ({ page }, info) => {
  await openCapture(page)
  const shutter = page.getByRole('button', { name: /^Chụp/ })
  await expect(shutter).toBeInViewport()
  const preview = page.locator('.preview-frame')
  if (info.project.name === 'iphone') {
    const [p, tabs] = await Promise.all([preview.boundingBox(), page.getByRole('radiogroup', { name: 'Nhóm lựa chọn' }).boundingBox()])
    expect(p!.y + p!.height).toBeLessThanOrEqual(tabs!.y)
  } else {
    const { scroll, inner } = await page.evaluate(() => ({ scroll: document.documentElement.scrollHeight, inner: innerHeight }))
    expect(scroll).toBeLessThanOrEqual(inner)
  }
})

test('frame cards are painted radios that arrow keys move', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  const frames = page.getByRole('radiogroup', { name: 'Khung' })
  await expect(frames.locator('img').first()).toBeVisible() // painted, not text
  const radios = frames.getByRole('radio')
  await expect(radios.first()).toBeChecked()
  const mat = page.locator('.preview-box')
  const before = await mat.evaluate((e) => getComputedStyle(e).backgroundColor)
  await radios.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(radios.nth(1)).toBeChecked() // the next frame is chosen and the mat takes its paper colour
  await expect.poll(() => mat.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(before)
})

test('strip fills as shots are taken', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await openCapture(page)
  const current = page.locator('[aria-current=step]:visible')
  await expect(current).toContainText('Chọn khung')
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp$/ }).click()
  await expect(page.locator('[data-filled="true"]')).toHaveCount(1, { timeout: 8000 })
  await expect(page.getByText('Ảnh 1/4')).toBeVisible() // the shot waits for Chụp tiếp
  await page.getByRole('button', { name: 'Chụp tiếp' }).click()
  await expect(page.getByText('Ảnh 2/4')).toBeVisible()
  await expect(current).toContainText('Chụp ảnh')
})

test('Space while a shot is being taken starts no countdown', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await page.addInitScript(() => {
    const original = window.createImageBitmap.bind(window)
    // A slow capture keeps the "taking" window open long enough to hit it.
    window.createImageBitmap = (async (...args: unknown[]) => {
      await new Promise((r) => setTimeout(r, 2500))
      return (original as (...a: unknown[]) => Promise<ImageBitmap>)(...args)
    }) as typeof window.createImageBitmap
  })
  await openCapture(page)
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp$/ }).click()
  const live = page.locator('[aria-live=assertive]')
  await expect(live).toContainText('1')
  await expect(live).toHaveText('') // count is over, the photo is still being taken
  await page.locator('body').click({ position: { x: 1, y: 1 } }) // Space on a focused button does not reach the shortcut
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toBeVisible({ timeout: 8000 })
  expect(await live.textContent()).toBe('') // no retry: a second countdown would be counting down right now
  await expect(page.getByText('Ảnh 1/4')).toBeVisible() // a late Space would have kept the shot and moved this to Ảnh 2
})
