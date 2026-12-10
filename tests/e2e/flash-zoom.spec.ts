import { expect, test, type Page } from '@playwright/test'
import { GIVE_UP_MS } from '../../src/camera/flash-shot'

interface Grab {
  args: number[]
  flashOn: string | null
  opacity: string
  /** Red of the middle pixel of the grabbed bitmap. */
  pixel?: number
}
declare global {
  interface Window {
    __grabs: Grab[]
    __flashSeen: boolean
  }
}

/** Replaces the camera with a canvas stream: edges red, centre grey (so a crop shows in the pixels), at the given brightness. */
async function useStubCamera(page: Page, { width, height, level = 1, latencyMs = -1 }: { width: number; height: number; level?: number; latencyMs?: number }) {
  await page.addInitScript(
    ([w, h, base, latency]) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const ctx = c.getContext('2d')!
        // With a latency, the picture only gets bright `latency` ms after the overlay went on, like a camera that delivers late frames.
        const history: [number, boolean][] = []
        const paint = () => {
          let k = base
          if (latency >= 0) {
            const now = performance.now()
            history.push([now, document.querySelector('.flash-overlay')?.getAttribute('data-on') === 'true'])
            const seen = history.findLast(([t]) => t <= now - latency)
            k = base * (seen?.[1] ? 1 : 0.45)
          }
          const g = ctx.createLinearGradient(0, 0, w, 0)
          g.addColorStop(0, `rgb(${255 * k},${90 * k},${90 * k})`)
          g.addColorStop(0.5, `rgb(${120 * k},${120 * k},${120 * k})`)
          g.addColorStop(1, `rgb(${255 * k},${90 * k},${90 * k})`)
          ctx.fillStyle = g
          ctx.fillRect(0, 0, w, h)
        }
        paint()
        setInterval(paint, 33)
        return c.captureStream(30)
      }
      window.__grabs = []
      const original = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>
      window.createImageBitmap = ((...args: unknown[]) => {
        const overlay = document.querySelector('.flash-overlay')
        // Only the shutter grab passes a video element.
        const grab: Grab = { args: args.slice(1) as number[], flashOn: overlay?.getAttribute('data-on') ?? null, opacity: overlay ? getComputedStyle(overlay).opacity : '' }
        if (overlay && args[0] instanceof HTMLVideoElement) window.__grabs.push(grab)
        const result = original(...args)
        void result.then((bmp) => {
          const c = document.createElement('canvas')
          c.width = c.height = 1
          const ctx = c.getContext('2d')!
          ctx.drawImage(bmp, bmp.width / 2, bmp.height / 2, 1, 1, 0, 0, 1, 1)
          grab.pixel = ctx.getImageData(0, 0, 1, 1).data[0]
        })
        return result
      }) as typeof window.createImageBitmap
    },
    [width, height, level, latencyMs],
  )
}

/** `E2E_CPU_THROTTLE=4` slows the page 4x, like a busy CI runner, to shake out timing assumptions. */
async function throttleCpu(page: Page) {
  const rate = Number(process.env.E2E_CPU_THROTTLE ?? 1)
  if (rate > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate })
}

/** Records that the flash overlay was on at least once: with a stalled camera it is on for under a second, too short to catch by polling. */
async function watchFlash(page: Page) {
  await page.addInitScript(() => {
    window.__flashSeen = false
    new MutationObserver((records) => {
      for (const r of records) if ((r.target as Element).classList?.contains('flash-overlay') && (r.target as Element).getAttribute('data-on') === 'true') window.__flashSeen = true
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-on'] })
  })
}
/** The rest of a 3 s countdown, then the flash's own give-up, then margin for a slow runner. */
const STUCK_AFTER_MS = 3000 + GIVE_UP_MS + 10_000

async function openCapture(page: Page) {
  await throttleCpu(page)
  await page.goto('/?season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
}

async function shoot(page: Page) {
  await page.getByRole('radio', { name: '3 giây' }).click()
  await page.getByRole('button', { name: /^Chụp/ }).click()
  await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toBeEnabled({ timeout: 15_000 })
}

/** Red channel at the left edge of the preview canvas, 0-255. */
async function leftEdgeRed(page: Page) {
  const png = await page.locator('.preview-frame canvas').first().screenshot()
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return ctx.getImageData(2, Math.floor(img.height / 2), 1, 1).data[0]
  }, png.toString('base64'))
}

test.describe('screen flash', () => {
  test('is on by default and remembers the choice', async ({ page }) => {
    await openCapture(page)
    const toggle = page.getByLabel('Đèn flash')
    await expect(toggle).toBeChecked()
    await page.getByText('Đèn flash', { exact: true }).click()
    await expect(toggle).not.toBeChecked()
    await page.reload()
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await expect(page.getByLabel('Đèn flash')).not.toBeChecked()
  })

  test('grabs the frame while the light is on, then fades', async ({ page }) => {
    test.slow()
    await useStubCamera(page, { width: 1280, height: 720 })
    await openCapture(page)
    await shoot(page)
    const grabs = await page.evaluate(() => window.__grabs)
    expect(grabs).toHaveLength(1)
    expect(grabs[0].flashOn).toBe('true')
    expect(grabs[0].opacity).toBe('1')
    await expect(page.locator('.flash-overlay')).toHaveAttribute('data-on', 'false')
  })

  test('grabs a lit frame even when the camera delivers frames 200 ms late', async ({ page }) => {
    test.slow()
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1'))
    await useStubCamera(page, { width: 1280, height: 720, latencyMs: 200 })
    await openCapture(page)
    await shoot(page)
    const [grab] = await page.evaluate(() => window.__grabs)
    // Unlit centre pixel is 120 * 0.45 = 54, lit is 120.
    expect(grab.pixel).toBeGreaterThan(100)
  })

  test('paused video during the countdown does not leave the screen white', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1'))
    await watchFlash(page)
    await useStubCamera(page, { width: 1280, height: 720 })
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp/ }).click()
    await page.evaluate(() => document.querySelector('video')!.pause())
    await expect.poll(() => page.evaluate(() => window.__flashSeen), { timeout: STUCK_AFTER_MS }).toBe(true)
    await expect(page.locator('.flash-overlay')).toHaveAttribute('data-on', 'false', { timeout: STUCK_AFTER_MS })
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled({ timeout: STUCK_AFTER_MS })
    expect(await page.evaluate(() => window.__grabs.length)).toBe(0)
  })

  test('ended camera during the countdown shows the error, not a white screen', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1'))
    await watchFlash(page)
    await useStubCamera(page, { width: 1280, height: 720 })
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp/ }).click()
    await page.evaluate(() => (document.querySelector('video')!.srcObject as MediaStream).getTracks().forEach((t) => { t.stop(); t.dispatchEvent(new Event('ended')) }))
    await expect.poll(() => page.evaluate(() => window.__flashSeen), { timeout: STUCK_AFTER_MS }).toBe(true)
    await expect(page.locator('.flash-overlay')).toHaveAttribute('data-on', 'false', { timeout: STUCK_AFTER_MS })
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible({ timeout: STUCK_AFTER_MS })
    await expect.poll(() => page.locator('.flash-overlay').evaluate((e) => getComputedStyle(e).opacity)).toBe('0')
  })

  test('countdown that ends in a hidden tab is cancelled', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1'))
    await watchFlash(page)
    await useStubCamera(page, { width: 1280, height: 720 })
    await openCapture(page)
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp/ }).click()
    await page.evaluate(() => Object.defineProperty(document, 'hidden', { value: true, configurable: true }))
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled({ timeout: STUCK_AFTER_MS })
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => [window.__grabs.length, window.__flashSeen])).toEqual([0, false])
    await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toHaveCount(0)
  })

  test('tip goes away by itself after 8 seconds', async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one project is enough')
    await openCapture(page)
    const tip = page.getByText('Tăng độ sáng màn hình để đèn flash rõ hơn')
    await expect(tip).toBeVisible()
    await expect(tip).toBeHidden({ timeout: 10_000 })
  })

  test('zoom pills are gone while the shot is held for review', async ({ page }) => {
    test.slow()
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1'))
    await useStubCamera(page, { width: 1920, height: 1440 })
    await openCapture(page)
    await shoot(page)
    await expect(page.getByRole('radiogroup', { name: 'Thu phóng' })).toHaveCount(0)
  })

  test('shows its tip at idle, once, away from the other controls', async ({ page }) => {
    test.slow()
    await useStubCamera(page, { width: 1920, height: 1440 })
    await openCapture(page)
    const tip = page.getByRole('status').filter({ hasText: 'Tăng độ sáng màn hình để đèn flash rõ hơn' })
    await expect(tip).toBeVisible()
    const t = (await tip.boundingBox())!
    const controls = [page.getByText(/^Ảnh \d\/\d$/), page.getByRole('radiogroup', { name: 'Đếm ngược' }), page.getByRole('radiogroup', { name: 'Thu phóng' })]
    for (const c of controls) {
      const r = (await c.boundingBox())!
      const apart = t.x + t.width <= r.x || r.x + r.width <= t.x || t.y + t.height <= r.y || r.y + r.height <= t.y
      expect(apart).toBe(true)
    }
    await page.getByRole('radio', { name: '3 giây' }).click()
    await page.getByRole('button', { name: /^Chụp/ }).click()
    await expect(tip).toBeHidden() // gone as soon as the countdown starts
    await expect(page.getByRole('button', { name: 'Chụp tiếp' })).toBeEnabled({ timeout: 15_000 })
    await page.reload()
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
    await expect(tip).toBeHidden()
  })

  test('tip can be dismissed', async ({ page }) => {
    await openCapture(page)
    await page.getByRole('button', { name: 'Đóng mẹo' }).click()
    await expect(page.getByText('Tăng độ sáng màn hình để đèn flash rõ hơn')).toBeHidden()
  })

  test('countdown light moves nothing', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1'))
    await openCapture(page)
    const frame = page.locator('.preview-frame')
    const mat = page.locator('.preview-box')
    const before = [await frame.boundingBox(), await mat.boundingBox()]
    await page.getByRole('radio', { name: '10 giây' }).click()
    await page.getByRole('button', { name: /^Chụp/ }).click()
    await expect(page.locator('.stage-lit')).toBeVisible()
    expect([await frame.boundingBox(), await mat.boundingBox()]).toEqual(before)
  })
})

test('camera picker shows the short name untruncated and keeps the chip row on one line', async ({ page }) => {
  await page.addInitScript(() => {
    const names = ['MacBook Pro Camera', 'iPhone 15 Pro Camera']
    const real = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices)
    navigator.mediaDevices.enumerateDevices = async () => [
      ...(await real()).filter((d) => d.kind !== 'videoinput'),
      ...names.map((label, i) => ({ kind: 'videoinput', deviceId: `cam${i}`, label, groupId: '', toJSON: () => ({}) }) as MediaDeviceInfo),
    ]
  })
  await openCapture(page)
  const row = page.locator('.chip-row')
  const picker = page.getByLabel('Chọn camera')
  await expect(picker).toBeVisible()
  await expect(picker.locator('option').first()).toHaveText('MacBook Pro') // short name; the full one is the title
  await expect(picker.locator('option').first()).toHaveAttribute('title', /MacBook Pro Camera/)
  expect(await picker.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  const chip = (await page.getByLabel('Đèn flash').locator('xpath=ancestor::label').boundingBox())!
  const box = (await row.boundingBox())!
  // The row has 4px padding above and below its chips.
  expect(box.height).toBeLessThanOrEqual(chip.height + 8 + 1)
})

test.describe('light check', () => {
  test('hints when the room is dark, after about a second', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('flashTipSeen', '1')) // the tip would take the chip's place
    await useStubCamera(page, { width: 1280, height: 720, level: 0.3 })
    await openCapture(page)
    await expect(page.getByText('Phòng hơi tối, thêm đèn hoặc quay mặt về phía sáng')).toBeVisible({ timeout: 8000 })
  })

  test('stays quiet in a bright room', async ({ page }) => {
    await useStubCamera(page, { width: 1280, height: 720, level: 1 })
    await openCapture(page)
    await page.waitForTimeout(2500)
    await expect(page.getByRole('status').filter({ hasText: /Phòng hơi tối|sau lưng/ })).toHaveCount(0)
  })
})

test.describe('zoom', () => {
  test('offers 1×, 1,5× and 2× on a 4:3 camera as 44px radios', async ({ page }) => {
    await useStubCamera(page, { width: 1920, height: 1440 })
    await openCapture(page)
    const group = page.getByRole('radiogroup', { name: 'Thu phóng' })
    await expect(group.getByRole('radio')).toHaveCount(3)
    await expect(group.getByRole('radio', { name: 'Thu phóng 1 lần' })).toBeChecked()
    await expect(group.getByRole('radio', { name: 'Thu phóng 1,5 lần' })).toBeAttached()
    for (const label of await group.locator('label').all()) expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  test('1080p camera offers 1× and 1,5× only; 720p hides the group', async ({ page }) => {
    await useStubCamera(page, { width: 1920, height: 1080 })
    await openCapture(page)
    await expect(page.getByRole('radiogroup', { name: 'Thu phóng' }).getByRole('radio')).toHaveCount(2)
    const small = await page.context().newPage()
    await useStubCamera(small, { width: 1280, height: 720 })
    await openCapture(small)
    await expect(small.getByRole('radiogroup', { name: 'Thu phóng' })).toHaveCount(0)
  })

  test('picking 2× crops the preview and the saved shot the same way', async ({ page }) => {
    test.slow()
    await useStubCamera(page, { width: 1920, height: 1440 })
    await openCapture(page)
    const wide = await leftEdgeRed(page)
    await page.getByRole('radiogroup', { name: 'Thu phóng' }).getByText('2×').click()
    await expect.poll(() => leftEdgeRed(page)).toBeLessThan(wide - 40)
    await shoot(page)
    const [grab] = await page.evaluate(() => window.__grabs)
    // The centred half of the frame: the same region the preview crops from.
    expect(grab.args).toEqual([480, 360, 960, 720])
  })
})

test('camera picker is hidden with a single camera', async ({ page }) => {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices)
    navigator.mediaDevices.enumerateDevices = async () => [
      ...(await real()).filter((d) => d.kind !== 'videoinput'),
      { kind: 'videoinput', deviceId: 'cam0', label: 'MacBook Pro Camera', groupId: '', toJSON: () => ({}) } as MediaDeviceInfo,
    ]
  })
  await openCapture(page)
  await expect(page.getByLabel('Chọn camera')).toHaveCount(0)
})
