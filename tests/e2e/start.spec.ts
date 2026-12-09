import { expect, test } from '@playwright/test'

test('start screen fits the viewport with strip, headline and button', async ({ page }) => {
  await page.goto('/?season=none')
  const strip = page.getByRole('img', { name: 'Dải ảnh mẫu' })
  const viewport = page.viewportSize()!
  for (const el of [strip, page.getByRole('heading', { name: 'mai’s corner' }), page.getByRole('button', { name: 'Bắt đầu chụp' })]) {
    const box = (await el.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(viewport.height)
  // The sample is a real composed frame, not an empty wireframe.
  const canvas = strip.locator('canvas')
  await expect(canvas).toBeVisible()
  const painted = () =>
    canvas.evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 400) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) n++
      return n
    })
  await expect.poll(painted).toBeGreaterThan(200)
  await expect(page.locator('.scene')).toHaveCount(0) // outside the season: no Noel scene
})

const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/** Gift on a phone: one short diagonal ribbon over the strip's top-right corner, clear of the brand, the lockup and the button. */
async function expectGiftRibbon(page: import('@playwright/test').Page) {
  await expect(page.locator('.band-v')).toBeHidden()
  const g = await page.evaluate(() => {
    const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect()
    const band = document.querySelector<HTMLElement>('.band-h')!
    const b = band.getBoundingClientRect(), strip = rect('.strip-wrap')
    const angle = Math.round((Math.atan2(...(() => { const m = new DOMMatrix(getComputedStyle(band).transform); return [m.b, m.a] as [number, number] })()) * 180) / Math.PI)
    const toRect = (r: DOMRect) => ({ x: r.left, y: r.top, width: r.width, height: r.height })
    return {
      angle,
      centre: [b.x + b.width / 2, b.y + b.height / 2],
      corner: [strip.right, strip.top],
      length: band.offsetWidth,
      thickness: band.offsetHeight,
      others: [rect('.scene-brand'), ...[...document.querySelector('.scene-hero')!.children].map((e) => e.getBoundingClientRect())].map(toRect),
    }
  })
  expect(g.angle).toBe(45)
  expect(Math.abs(g.centre[0] - (g.corner[0] + 14))).toBeLessThan(16) // the strip's bounding box includes its tilt
  expect(Math.abs(g.centre[1] - (g.corner[1] + 14))).toBeLessThan(16)
  const d = Math.SQRT1_2
  // Both ends run off the screen (top or left, and right or bottom): no floating cut end.
  const vp = page.viewportSize()!
  const [a, z] = [-1, 1].map((k) => [g.centre[0] + (k * g.length * d) / 2, g.centre[1] + (k * g.length * d) / 2])
  expect(a[0] < 0 || a[1] < 0).toBe(true)
  expect(z[0] > vp.width || z[1] > vp.height).toBe(true)
  // Distance from each box to the ribbon's centre line (sampled every 4 px) must exceed half its thickness plus 8 px.
  for (const box of g.others) {
    let min = Infinity
    for (let t = -g.length / 2; t <= g.length / 2; t += 4) {
      const px = g.centre[0] + t * d, py = g.centre[1] + t * d
      min = Math.min(min, Math.hypot(Math.max(box.x - px, 0, px - box.x - box.width), Math.max(box.y - py, 0, py - box.y - box.height)))
    }
    expect(min).toBeGreaterThan(g.thickness / 2 + 8)
  }
}

const THEMES = ['gift', 'paper', 'pine'] as const

async function expectNoelFits(page: import('@playwright/test').Page, theme: (typeof THEMES)[number]) {
  await page.goto(`/?season=noel&theme=${theme}`)
  await expect(page.getByRole('heading', { name: 'Merry Christmas' })).toBeVisible()
  await expect(page.getByText('mai’s corner', { exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  const viewport = page.viewportSize()!
  const sheet = await page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth])
  expect(sheet[0]).toBeLessThanOrEqual(viewport.height)
  expect(sheet[1]).toBeLessThanOrEqual(viewport.width)
  const canvas = page.getByRole('img', { name: 'Dải ảnh mẫu' }).locator('canvas')
  await expect(canvas).toBeVisible()
  await expect.poll(async () => (await canvas.boundingBox())!.y).toBeGreaterThanOrEqual(0) // paper: the strip prints out of the slot first
  const photos = (await canvas.boundingBox())!
  const lockup = [(await page.getByRole('heading', { name: 'Merry Christmas' }).boundingBox())!, (await page.getByRole('button', { name: 'Bắt đầu chụp' }).boundingBox())!]
  for (const box of [photos, ...lockup]) {
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  }
  expect(overlap(photos, lockup[0])).toBe(false)
  expect(overlap(photos, lockup[1])).toBe(false)
  const giftPhone = theme === 'gift' && viewport.width < 1024 // its diagonal ribbon and bow cross the strip corner on purpose: checked in expectGiftRibbon
  for (const decor of await page.locator('[data-decor]').all()) {
    if (giftPhone && (await decor.evaluate((e) => e.matches('.band-h, .deco-bow')))) continue
    const box = await decor.boundingBox() // null: hidden on this size
    if (box) for (const other of [photos, ...lockup]) expect(overlap(box, other)).toBe(false)
  }
  if (giftPhone) await expectGiftRibbon(page)
  // Bokeh discs (with their drift and blur) stay out of the lockup: rules, title and button.
  const hero = await page.evaluate(() => {
    const boxes = [...document.querySelector('.scene-hero')!.children].map((e) => e.getBoundingClientRect())
    const x = Math.min(...boxes.map((b) => b.left)), y = Math.min(...boxes.map((b) => b.top))
    return { x, y, width: Math.max(...boxes.map((b) => b.right)) - x, height: Math.max(...boxes.map((b) => b.bottom)) - y }
  })
  const discs = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.bokeh')].map((e) => ({ x: e.offsetLeft - 45, y: e.offsetTop - 35, width: e.offsetWidth + 90, height: e.offsetHeight + 70 })), // offset* ignore the drift transform; pad by its range
  )
  for (const disc of discs) expect(overlap(disc, hero)).toBe(false)
  // The strip is painted: not an empty cream sheet.
  const painted = () =>
    canvas.evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 400) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) n++
      return n
    })
  await expect.poll(painted).toBeGreaterThan(200)
  await expect(page.locator('[data-season-snow] > *').first()).toBeAttached()
}

for (const theme of THEMES) {
  test(`noel ${theme} start screen fits without overlap`, async ({ page }) => {
    await expectNoelFits(page, theme)
  })
}

// Phone with browser toolbars (not in the project list): 390x664.
test.describe('short phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  for (const theme of THEMES) {
    test(`noel ${theme} fits 390x664 without scroll or overlap`, async ({ page }, info) => {
      test.skip(info.project.name !== 'iphone', 'one phone project is enough')
      await expectNoelFits(page, theme)
    })
  }
})

// iPad portrait uses the phone layout.
test.describe('tablet portrait', () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true })
  test('noel gift fits 820x1180 without scroll or overlap', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone', 'one phone project is enough')
    await expectNoelFits(page, 'gift')
  })
})

// Contrast uses the theme's base colours; the grain and vignette overlays are ignored (they are subtle).
const contrastRatio = (a: number[], b: number[]) => {
  const lum = (c: number[]) => {
    const [r, g, b2] = c.map((v) => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

for (const theme of THEMES) {
  test(`noel ${theme} text and button contrast meets WCAG`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
    await page.goto(`/?season=noel&theme=${theme}`)
    await expect(page.getByRole('heading', { name: 'Merry Christmas' })).toBeVisible()
    const colors = await page.evaluate(() => {
      const rgb = (s: string) => s.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number)
      const of = (sel: string) => {
        const cs = getComputedStyle(document.querySelector(sel)!)
        return { fg: rgb(cs.color), bg: rgb(cs.backgroundColor) }
      }
      return {
        page: rgb(getComputedStyle(document.querySelector('.scene')!).backgroundColor),
        rule: rgb(getComputedStyle(document.querySelector('.scene-rule')!).color),
        brand: rgb(getComputedStyle(document.querySelector('.scene-brand')!).color),
        title: rgb(getComputedStyle(document.querySelector('.scene-title')!).color),
        cta: of('.scene-cta'),
      }
    })
    for (const k of ['rule', 'brand'] as const) expect(contrastRatio(colors[k], colors.page), k).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.cta.fg, colors.cta.bg), 'cta').toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(colors.title, colors.page), 'script title').toBeGreaterThanOrEqual(3)
  })
}

test('noel sample strip loads the three teddy photos', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  const teddy = new Set<string>()
  page.on('request', (r) => {
    const m = /teddy-([123])[^/]*\.webp$/.exec(new URL(r.url()).pathname)
    if (m) teddy.add(m[1])
  })
  await page.goto('/?season=noel&theme=gift')
  await expect.poll(() => teddy.size).toBe(3)
})

test('noel start picks one of three themes without ?theme and keeps it into capture', async ({ page }) => {
  await page.goto('/?season=noel')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', /^(gift|paper|pine)$/)
  const theme = await html.getAttribute('data-theme')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  await expect(html).toHaveAttribute('data-theme', theme!)
})
