import { fastCountdown } from './fast-countdown'
import { readFileSync } from 'node:fs'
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
  // Exact name: filled strip slots are named "Chụp lại tấm N". An empty countdown text is not "ready" (count 0 is still busy); an enabled shutter is.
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
  await expect(decision).toBeFocused({ timeout: 20_000 })
  await expect(filled).toHaveCount(1)
  await expect(page.getByText('Ảnh 1/4')).toBeVisible() // nothing advances on its own
  await page.keyboard.press('Space') // Chụp tiếp
  await expect(decision).toBeFocused({ timeout: 20_000 })
  await expect(filled).toHaveCount(2)

  // R retakes the frozen shot: a countdown starts, the slot count stays 2 and the new shot freezes again.
  await page.keyboard.press('r')
  await expect(page.locator('[aria-live=assertive]')).toContainText('3')
  await expect(decision).toBeFocused({ timeout: 20_000 })
  await expect(filled).toHaveCount(2)

  await page.keyboard.press('Space')
  await expect(decision).toBeFocused({ timeout: 20_000 })
  await expect(filled).toHaveCount(3)
  await page.keyboard.press('Space') // the default frame (classic-strip) takes 4 shots
  await expect(page.getByRole('button', { name: 'Xong', exact: true })).toBeFocused({ timeout: 20_000 })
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
  const mirror = page.getByRole('checkbox', { name: 'Lật ảnh' })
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
  await expect(current).toContainText('Chụp ảnh')
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp$/ }).click()
  await expect(page.locator('[data-filled="true"]')).toHaveCount(1, { timeout: 20_000 })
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
  await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toBeVisible({ timeout: 20_000 })
  expect(await live.textContent()).toBe('') // no retry: a second countdown would be counting down right now
  await expect(page.getByText('Ảnh 1/4')).toBeVisible() // a late Space would have kept the shot and moved this to Ảnh 2
})

test.describe('virtual backdrop and camera gaps', () => {
  test.skip(({ isMobile }) => isMobile, 'laptop projects only')

  test('segmenter loads once the camera is live, before a backdrop is chosen', async ({ page }) => {
    const model = page.waitForRequest(/\/models\/longpipe\/small-landscape\.onnx/, { timeout: 15_000 })
    await openCapture(page)
    await model
  })

  test('a shot with a backdrop segments the captured still', async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    test.slow()
    // The segmenter resizes its input with createImageBitmap; the preview feeds it the video, a still is an ImageBitmap.
    await page.addInitScript(() => {
      const w = window as unknown as { __stillSegments: number }
      w.__stillSegments = 0
      const make = window.createImageBitmap.bind(window) as (...args: unknown[]) => Promise<ImageBitmap>
      window.createImageBitmap = ((...args: unknown[]) => {
        if (args[0] instanceof ImageBitmap && args.length > 5) w.__stillSegments++
        return make(...args)
      }) as typeof window.createImageBitmap
    })
    await openCapture(page)
    await page.getByRole('radio', { name: 'Phông', exact: true }).check({ force: true })
    await page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio').nth(1).check({ force: true })
    await expect(page.getByText('Đang chuẩn bị phông...')).toBeHidden({ timeout: 30_000 })
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: /^(Chụp tiếp|Xong)$/ })).toBeFocused({ timeout: 10_000 })
    expect(await page.evaluate(() => (window as unknown as { __stillSegments: number }).__stillSegments)).toBeGreaterThan(0)
  })

  test('a stalled still model does not hold the photo', async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await fastCountdown(page)
    await page.route(/\/models\/longpipe\/medium-.*\.onnx/, () => undefined) // the request never gets an answer
    await openCapture(page)
    await page.getByRole('radio', { name: 'Phông', exact: true }).check({ force: true })
    await page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio').nth(1).check({ force: true })
    await expect(page.getByText('Đang chuẩn bị phông...')).toBeHidden({ timeout: 30_000 })
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp( Space)?$/ }).click()
    // Without the 2.5 s wait the photo would hold for the 30 s model download timeout. CI runners are slow, so the bound here is loose.
    await expect(page.getByRole('button', { name: /^(Chụp tiếp|Xong)$/ })).toBeFocused({ timeout: 15_000 })
  })

  test('uploaded photos get the chosen backdrop when the camera is blocked', async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'))
      const w = window as unknown as { __runs: number }
      w.__runs = 0
      const post = Worker.prototype.postMessage as (this: Worker, ...a: unknown[]) => void
      Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
        if ((a[0] as { type?: string } | null)?.type === 'run') w.__runs++
        return post.apply(this, a)
      } as typeof Worker.prototype.postMessage
    })
    await page.goto('/?season=none')
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await page.getByRole('radio', { name: 'Phông', exact: true }).check({ force: true })
    await page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio').nth(1).check({ force: true })
    // Straight away, before the cutout model has loaded: the photos must wait for it, not skip it.
    const photo = (i: number) => ({ name: `t${i}.webp`, mimeType: 'image/webp', buffer: readFileSync(`src/season/assets/teddy-${(i % 3) + 1}.webp`) })
    await page.locator('input[type=file]').setInputFiles([0, 1, 2, 3].map(photo))
    await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible({ timeout: 30_000 })
    expect(await page.evaluate(() => (window as unknown as { __runs: number }).__runs)).toBeGreaterThanOrEqual(4)
  })

  // delay 6 s: the medium model is slow but within the upload budget. delay 25 s: it is not, so the small model cuts the photo out.
  for (const [delay, model] of [[6_000, 'medium'], [25_000, 'small']] as const) {
    test(`uploaded photo is cut out by the ${model} model when the medium download takes ${delay / 1000} s`, async ({ page }, info) => {
      test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
      test.setTimeout(60_000)
      await page.addInitScript(() => {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'))
        const w = window as unknown as { __models: string[] }
        w.__models = []
        const post = Worker.prototype.postMessage as (this: Worker, ...a: unknown[]) => void
        Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
          const m = a[0] as { type?: string; name?: string } | null
          if (m?.type === 'run') w.__models.push(m.name!)
          return post.apply(this, a)
        } as typeof Worker.prototype.postMessage
      })
      await page.route('**/models/longpipe/medium-*.onnx', async (route) => {
        await new Promise((done) => setTimeout(done, delay))
        await route.continue().catch(() => undefined)
      })
      await page.goto('/?season=none')
      await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
      await page.getByRole('radio', { name: 'Phông', exact: true }).check({ force: true })
      await page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio').nth(1).check({ force: true })
      const photo = readFileSync('src/season/assets/teddy-1.webp')
      await page.locator('input[type=file]').setInputFiles({ name: 't.webp', mimeType: 'image/webp', buffer: photo })
      const separating = page.getByRole('status').filter({ hasText: 'Đang tách nền' })
      await expect(separating).toBeVisible()
      await expect(separating).toBeHidden({ timeout: 45_000 })
      const models = await page.evaluate(() => (window as unknown as { __models: string[] }).__models)
      expect(models.some((m) => m.startsWith(model))).toBe(true)
      if (model === 'small') expect(models.some((m) => m.startsWith('medium'))).toBe(false)
      await expect(page.getByText('Chưa tải được phông ảo')).toHaveCount(0)
    })
  }

  test('says so when the camera has no picture', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { get: () => 0 }))
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.keyboard.press('Space')
    await expect(page.getByRole('status').filter({ hasText: 'Camera chưa có hình nên chưa chụp được. Tắt các app khác đang dùng camera rồi bấm Chụp lại.' })).toBeVisible({ timeout: 20_000 })
  })
})
