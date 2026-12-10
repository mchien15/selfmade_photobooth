import { expect, test, type Page } from '@playwright/test'

interface Grab {
  args: number[]
  flashOn: string | null
  opacity: string
}
declare global {
  interface Window {
    __grabs: Grab[]
  }
}

/** Replaces the camera with a canvas stream: edges red, centre grey (so a crop shows in the pixels), at the given brightness. */
async function useStubCamera(page: Page, { width, height, level = 1 }: { width: number; height: number; level?: number }) {
  await page.addInitScript(
    ([w, h, k]) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const ctx = c.getContext('2d')!
        const paint = () => {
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
        if (overlay && args[0] instanceof HTMLVideoElement) window.__grabs.push({ args: args.slice(1) as number[], flashOn: overlay.getAttribute('data-on'), opacity: getComputedStyle(overlay).opacity })
        return original(...args)
      }) as typeof window.createImageBitmap
    },
    [width, height, level],
  )
}

async function openCapture(page: Page) {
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

test('camera picker with long names keeps the chip row on one line', async ({ page }) => {
  await page.addInitScript(() => {
    const names = ['MacBook Pro Camera (Built-in, 0000:0000)', 'iPhone of someone with a long name Camera (Continuity)']
    const real = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices)
    navigator.mediaDevices.enumerateDevices = async () => [
      ...(await real()).filter((d) => d.kind !== 'videoinput'),
      ...names.map((label, i) => ({ kind: 'videoinput', deviceId: `cam${i}`, label, groupId: '', toJSON: () => ({}) }) as MediaDeviceInfo),
    ]
  })
  await openCapture(page)
  const row = page.locator('.chip-row')
  await expect(page.getByLabel('Chọn camera')).toBeVisible()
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
    await expect(page.getByText('Phòng hơi tối, bật đèn flash hoặc thêm đèn')).toBeVisible({ timeout: 8000 })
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
