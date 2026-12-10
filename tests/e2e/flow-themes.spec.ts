import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const THEMES = ['gift', 'paper', 'pine'] as const
const photo = (i: number) => ({ name: `t${i}.webp`, mimeType: 'image/webp', buffer: readFileSync(`src/season/assets/teddy-${(i % 3) + 1}.webp`) })

type Box = { x: number; y: number; width: number; height: number }
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
/** All rects in one step: a per-element boundingBox() on a snapshot waits forever for one that hides in between (the 8 s light tip, a status). */
const boxes = (loc: Locator): Promise<Box[]> =>
  loc.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height).map(({ x, y, width, height }) => ({ x, y, width, height })))
/** Result is a fixed scene: it never scrolls, so check that the lockup and both links sit fully inside the viewport. */
async function expectLockupInView(page: Page) {
  const vp = page.viewportSize()!
  const inView = (b: Box | null, what: string) => {
    expect(b, what).not.toBeNull()
    expect(b!.x, what).toBeGreaterThanOrEqual(0)
    expect(b!.y, what).toBeGreaterThanOrEqual(0)
    expect(b!.x + b!.width, what).toBeLessThanOrEqual(vp.width)
    expect(b!.y + b!.height, what).toBeLessThanOrEqual(vp.height)
  }
  inView(await page.locator('.scene-hero').boundingBox(), 'lockup')
  inView(await page.locator('.scene-actions [data-primary="true"]').boundingBox(), 'primary action')
  inView(await page.getByRole('button', { name: /Chụp lại từ đầu/ }).boundingBox(), 'new set link')
  inView(await page.getByRole('button', { name: /Chỉnh lại ảnh/ }).boundingBox(), 'back link')
}
/** On result the decor is `.deco` (scene), never over a button or a link. */
async function expectDecorClearOfActions(page: Page) {
  const actions = await boxes(page.locator('button:visible'))
  for (const d of await boxes(page.locator('.deco'))) for (const a of actions) expect(overlap(d, a), JSON.stringify({ d, a })).toBe(false)
}
const noPageScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth)

async function openCapture(page: Page, theme: string) {
  await page.goto(`/?season=noel&theme=${theme}`)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
}
/** Fills every slot with teddy photos (the file input takes as many as there are free slots). */
async function openReview(page: Page, theme: string, frame?: RegExp, shots = 3) {
  await openCapture(page, theme)
  if (frame) await page.getByRole('radiogroup', { name: 'Khung' }).getByRole('radio', { name: frame }).check()
  await page.locator('input[type=file]').setInputFiles(Array.from({ length: shots }, (_, i) => photo(i)))
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
}
async function openResult(page: Page, theme: string, frame?: RegExp, shots?: number) {
  await openReview(page, theme, frame, shots)
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 15000 })
  // The paper print-out slides in once; measure after it lands.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)))
}

/** The corner detail must clear the camera, every control and the thumbnails. A hidden one (the phone bow) cannot overlap. */
async function expectCornerClear(page: Page) {
  const corner = (await boxes(page.locator('.corner')))[0]
  if (!corner) return
  const others = [
    ...(await boxes(page.locator('.preview-frame'))),
    ...(await boxes(page.locator('button:visible, label.pill, [role=radiogroup] label, input[type=range]'))),
  ]
  for (const o of others) expect(overlap(corner, o), JSON.stringify({ corner, o })).toBe(false)
}

for (const theme of THEMES) {
  test(`${theme} capture shows the field, cards and a clear corner detail`, async ({ page }) => {
    await openCapture(page, theme)
    await expect(page.locator('main.field')).toHaveAttribute('data-theme', theme)
    await expect(page.locator('.stage-panel')).toHaveCSS('background-color', theme === 'paper' ? 'rgb(255, 253, 249)' : 'rgb(251, 247, 241)')
    for (const gone of ['.garland-wire', '[data-season-preview]', '.plaid-band', '.sleigh-pass']) await expect(page.locator(gone)).toHaveCount(0)
    await expect(page.locator('.preview-frame img, .preview-frame [data-decor]')).toHaveCount(0) // the camera stays clean
    if ((page.viewportSize()?.width ?? 0) >= 1024) expect(await noPageScroll(page)).toBe(true)
    await expectCornerClear(page)
  })

  test(`${theme} review keeps the strip on the card with a clear corner detail`, async ({ page }) => {
    await openReview(page, theme)
    await expect(page.locator('main.field')).toHaveAttribute('data-theme', theme)
    await expect(page.locator('.stage-mat')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    if ((page.viewportSize()?.width ?? 0) >= 1024) expect(await noPageScroll(page)).toBe(true)
    await expectCornerClear(page)
  })

  test(`${theme} result puts the guest strip in the scene`, async ({ page }) => {
    await openResult(page, theme)
    await expectLockupInView(page)
    await expectDecorClearOfActions(page)
    const strip = (await page.getByRole('img', { name: 'Ảnh đã in' }).boundingBox())!
    const vp = page.viewportSize()!
    expect(strip.y).toBeGreaterThanOrEqual(0)
    expect(strip.y + strip.height).toBeLessThanOrEqual(vp.height)
    const download = (await page.locator('.scene-actions [data-primary="true"]').boundingBox())!
    expect(download.y + download.height, 'primary action on first paint').toBeLessThanOrEqual(vp.height)
    expect(overlap(strip, download)).toBe(false)
    for (const gone of ['.gift-tag', '.kraft', '.garland-wire']) await expect(page.locator(gone)).toHaveCount(0)
    // Decor that hangs over the page (not the gift ribbon, which is tied round the strip) stays off the photos and the buttons.
    if (theme !== 'gift') {
      for (const d of await boxes(page.locator('.deco'))) {
        expect(overlap(d, strip)).toBe(false)
        expect(overlap(d, download)).toBe(false)
      }
    }
  })
}

test.describe('other frames', () => {
  const FRAMES = [
    { name: '2x2', frame: /Santa's List/, shots: 4 },
    { name: 'landscape news', frame: /Christmas News/, shots: 3 },
  ]
  for (const theme of THEMES) {
    for (const f of FRAMES) {
      test(`${theme} result fits the ${f.name} frame`, async ({ page }, info) => {
        test.skip(info.project.name === 'laptop-1366', 'two sizes are enough')
        await openResult(page, theme, f.frame, f.shots)
        await expectLockupInView(page)
        const img = page.getByRole('img', { name: 'Ảnh đã in' })
        const [w, h, nw, nh] = await img.evaluate((e: HTMLImageElement) => [e.offsetWidth, e.offsetHeight, e.naturalWidth, e.naturalHeight])
        expect(w / h).toBeCloseTo(nw / nh, 1)
        const box = (await img.boundingBox())!
        const vp = page.viewportSize()!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(vp.width)
        expect(box.y + box.height).toBeLessThanOrEqual(vp.height)
        if (f.name === 'landscape news') expect(box.width, 'landscape strip is not shrunk for the decor').toBeGreaterThanOrEqual(vp.width >= 1024 ? 480 : theme === 'paper' ? 240 : 300)
      })
    }
  }
})

// Phone with browser toolbars: 390x664.
test.describe('short phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  for (const theme of THEMES) {
    test(`${theme} result shows the primary action at 390x664`, async ({ page }, info) => {
      test.skip(info.project.name !== 'iphone', 'one phone project is enough')
      await openResult(page, theme)
      await expectLockupInView(page)
      await expectDecorClearOfActions(page)
    })
  }
})

// The tilted strip (or the paper card holder) must not reach the date rule under it.
for (const size of [{ width: 390, height: 844 }, { width: 390, height: 664 }]) {
  test.describe(`phone result ${size.width}x${size.height} strip clears the date`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true })
    const FRAMES = [{ name: '1x3', frame: undefined, shots: 3 }, { name: '2x2', frame: /Santa's List/, shots: 4 }, { name: 'landscape', frame: /Christmas News/, shots: 3 }]
    for (const theme of THEMES) {
      for (const f of FRAMES) {
        test(`${theme} ${f.name}`, async ({ page }, info) => {
          test.skip(info.project.name !== 'iphone', 'one phone project is enough')
          await openResult(page, theme, f.frame, f.shots)
          const object = page.locator(theme === 'paper' ? '.card' : '.strip-wrap')
          const gap = (await page.locator('.scene-rule:visible').boundingBox())!.y - (await object.evaluate((e) => e.getBoundingClientRect().bottom))
          expect(gap, 'strip bottom to date rule').toBeGreaterThanOrEqual(12)
        })
      }
    }
  })
}

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  for (const theme of THEMES) {
    test(`${theme} runs no animation on capture and result`, async ({ page }, info) => {
      test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
      const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)
      await openReview(page, theme)
      expect(await running()).toBe(0)
      await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
      await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 15000 })
      expect(await running()).toBe(0)
    })
  }
})

test('out of season capture, review and result keep the plain layout', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  await page.goto('/?season=none')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  await expect(page.locator('.field, .corner')).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles([0, 1, 2, 3, 4, 5].map(photo)) // more than any frame has slots
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 15000 })
  await expect(page.locator('.field, .scene')).toHaveCount(0)
})

const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

for (const theme of THEMES) {
  test(`${theme} header text and inactive steps meet 4.5:1 on the field`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await openCapture(page, theme)
    const { ink, field } = await page.locator('main.field').evaluate((m) => {
      const rgb = (hex: string) => hex.trim().match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16))
      const cs = getComputedStyle(m)
      return { ink: rgb(cs.getPropertyValue('--ink')), field: rgb(cs.getPropertyValue('--field')) }
    })
    // Inactive steps are the ink at 75% over the field (grain and vignette ignored, as in the start screen test).
    const inactive = ink.map((v, i) => 0.75 * v + 0.25 * field[i])
    expect(ratio(ink, field)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(inactive, field)).toBeGreaterThanOrEqual(4.5)
  })
}

/** Gift ribbons and bow clear of the strip photo box, for every frame shape, on laptop and phone. */
async function giftClearances(page: Page) {
  return page.evaluate(() => {
    const strip = document.querySelector('img[alt="Ảnh đã in"]')!.getBoundingClientRect()
    const gap = (r: DOMRect) => Math.max(r.left - strip.right, strip.left - r.right, r.top - strip.bottom, strip.top - r.bottom)
    const el = (sel: string) => document.querySelector<HTMLElement>(sel)!
    // The bow's four corners after its transform (offsetParent is the full-screen scene).
    const bowEl = el('.deco-bow')
    const cs = getComputedStyle(bowEl)
    const m = new DOMMatrix(cs.transform)
    const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat)
    const corners = [[0, 0], [bowEl.offsetWidth, 0], [bowEl.offsetWidth, bowEl.offsetHeight], [0, bowEl.offsetHeight]].map(([x, y]) => {
      const p = m.transformPoint({ x: x - ox, y: y - oy })
      return { x: p.x + ox + bowEl.offsetLeft, y: p.y + oy + bowEl.offsetTop }
    })
    // Separating-axis test against the strip box grown by 8 px: true when the bow comes closer than that.
    const g = 8
    const rect = [{ x: strip.left - g, y: strip.top - g }, { x: strip.right + g, y: strip.top - g }, { x: strip.right + g, y: strip.bottom + g }, { x: strip.left - g, y: strip.bottom + g }]
    const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }, ...corners.map((c, i) => { const n = corners[(i + 1) % 4]; return { x: -(n.y - c.y), y: n.x - c.x } })]
    const proj = (pts: { x: number; y: number }[], a: { x: number; y: number }) => { const v = pts.map((p) => p.x * a.x + p.y * a.y); return [Math.min(...v), Math.max(...v)] }
    const bowTooClose = axes.every((a) => { const [a0, a1] = proj(corners, a), [b0, b1] = proj(rect, a); return a1 >= b0 && b1 >= a0 })
    if (innerWidth >= 1024) return { phone: false, ribbonH: gap(el('.band-h').getBoundingClientRect()), ribbonV: gap(el('.band-v').getBoundingClientRect()), bowTooClose }
    // Phone: one diagonal ribbon; every strip corner must be on the lower-left side, farther than half its width plus 8 px.
    const b = el('.band-h').getBoundingClientRect()
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2
    const ribbon = Math.min(...[[strip.left, strip.top], [strip.right, strip.top], [strip.right, strip.bottom], [strip.left, strip.bottom]].map(([x, y]) => -((x - cx) - (y - cy)) / Math.SQRT2 - el('.band-h').offsetHeight / 2))
    return { phone: true, ribbon, bowTooClose }
  })
}

test.describe('gift ribbons clear of the strip', () => {
  const FRAMES = [{ name: 'cream strip', frame: undefined, shots: 3 }, { name: '2x2', frame: /Santa's List/, shots: 4 }, { name: 'landscape news', frame: /Christmas News/, shots: 3 }]
  for (const f of FRAMES) {
    test(`gift result keeps clear of the ${f.name}`, async ({ page }, info) => {
      test.skip(info.project.name === 'laptop-1366' && f.name !== 'landscape news', 'two sizes are enough')
      await openResult(page, 'gift', f.frame, f.shots)
      const c = await giftClearances(page)
      expect(c.bowTooClose, 'bow within 8px of the strip').toBe(false)
      if (c.phone) expect(c.ribbon, 'ribbon edge to strip').toBeGreaterThanOrEqual(8)
      else {
        expect(c.ribbonH, 'horizontal ribbon to strip').toBeGreaterThanOrEqual(32)
        expect(c.ribbonV, 'vertical ribbon to strip').toBeGreaterThanOrEqual(32)
      }
    })
  }
})

test.describe('compose failure', () => {
  for (const theme of THEMES) {
    test(`${theme} result error text is readable on the strip`, async ({ page }, info) => {
      test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
      // The JPEG export is the last compose step; with no blob the result shows its error state.
      await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null) } })
      await openReview(page, theme)
      await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
      const alert = page.getByRole('alert')
      await expect(alert).toBeVisible({ timeout: 15000 })
      const { fg, bg } = await alert.evaluate((a) => {
        const rgb = (s: string) => s.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number)
        return { fg: rgb(getComputedStyle(a.querySelector('p')!).color), bg: rgb(getComputedStyle(a.closest('.strip-wrap')!).backgroundColor) }
      })
      expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5)
    })
  }
})

test('flash on a phone does not widen the page while the countdown runs', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'one phone project is enough')
  await openCapture(page, 'paper')
  await page.getByRole('radio', { name: '10 giây' }).click()
  await page.getByRole('button', { name: /^Chụp/ }).click()
  await expect(page.locator('main.bg-screen-light')).toBeVisible()
  // innerWidth would grow with a widened layout on mobile, so compare with the real device width.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
})
