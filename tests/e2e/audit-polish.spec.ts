import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const photo = (i: number) => ({ name: `t${i}.webp`, mimeType: 'image/webp', buffer: readFileSync(`src/season/assets/teddy-${(i % 3) + 1}.webp`) })

async function openCapture(page: Page, query = 'season=none') {
  await page.goto(`/?${query}`)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
}
async function openReview(page: Page, query = 'season=none') {
  await openCapture(page, query)
  await page.locator('input[type=file]').setInputFiles(Array.from({ length: query.includes('noel') ? 3 : 4 }, (_, i) => photo(i)))
  await expect(page.getByRole('button', { name: 'Xong, lưu ảnh' })).toBeVisible()
}

const maskOf = (el: Locator) => el.evaluate((e) => getComputedStyle(e).maskImage)
const scrollToEnd = (el: Locator) => el.evaluate((e) => { e.scrollTop = e.scrollHeight })

/** The scrolling option area and the button row below it, on a laptop. */
async function expectSoftEnds(list: Locator, below: Locator) {
  await expect(list).toBeVisible()
  expect(await list.evaluate((e) => e.scrollHeight > e.clientHeight), 'list overflows').toBe(true)
  const startMask = await maskOf(list)
  expect(startMask, 'fade at the bottom to start').not.toBe('none')
  await scrollToEnd(list)
  await expect.poll(() => maskOf(list), 'bottom fade gone at the end').not.toBe(startMask)
  const last = (await list.locator('label').last().boundingBox())!
  const fade = (await list.boundingBox())!
  expect(last.y + last.height, 'last card clear of the panel edge').toBeLessThanOrEqual(fade.y + fade.height)
  expect((await below.boundingBox())!.y).toBeGreaterThanOrEqual(last.y + last.height)
}

test.describe('laptop list ends', () => {
  test.skip(({ isMobile }) => isMobile, 'laptop layout')
  test.use({ viewport: { width: 1366, height: 650 } })

  test('capture cards fade at the bottom until scrolled to the end', async ({ page }) => {
    await openCapture(page)
    const list = page.locator('[data-scroll-fade]')
    await expectSoftEnds(list, page.getByRole('button', { name: /^Chụp$/ }))
    expect(await list.getAttribute('data-end')).not.toBeNull()
    await list.evaluate((e) => { e.scrollTop = 0 })
    await expect.poll(() => list.getAttribute('data-end')).toBeNull()
  })

  test('review frames fade at the bottom until scrolled to the end', async ({ page }) => {
    await openReview(page)
    await expectSoftEnds(page.locator('[data-scroll-fade]'), page.getByRole('button', { name: 'Xong, lưu ảnh' }))
  })
})

test.describe('phone dock', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone layout')

  for (const screen of ['capture', 'review'] as const) {
    test(`${screen} dock is a layer and the last card scrolls above it`, async ({ page }) => {
      if (screen === 'capture') await openCapture(page)
      else await openReview(page)
      const dock = page.locator('.dock')
      const layer = await dock.evaluate((e) => { const s = getComputedStyle(e); return { shadow: s.boxShadow, border: s.borderTopWidth, bg: s.backgroundColor } })
      expect(layer.shadow !== 'none' || layer.border !== '0px').toBe(true)
      expect(layer.shadow, 'soft shadow above the dock').not.toBe('none')
      expect(layer.border).toBe('1px')
      expect(layer.bg, 'opaque').toMatch(/^rgb\(/)
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      const lastCard = page.locator('main label:has(input[type=radio])').last()
      const card = (await lastCard.boundingBox())!
      const top = (await dock.boundingBox())!.y
      expect(card.y + card.height).toBeLessThanOrEqual(top)
    })
  }
})

test.describe('result header', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone layout')
  for (const width of [390, 360]) {
    for (const theme of ['gift', 'paper', 'pine']) {
      test(`${theme} colour buttons clear the corner art at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 })
        await openCapture(page, `season=noel&theme=${theme}`)
        await page.locator('input[type=file]').setInputFiles(Array.from({ length: 3 }, (_, i) => photo(i)))
        await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
        await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 15000 })
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)))
        const hits = await page.evaluate(() => {
          const buttons = [...document.querySelectorAll('.scene-brand [role=radiogroup] label')].map((l) => l.querySelector('span')!.getBoundingClientRect())
          const out: string[] = []
          for (const d of document.querySelectorAll('.scene .deco-wreath, .scene .deco-mistletoe')) {
            const r = d.getBoundingClientRect()
            buttons.forEach((b, i) => { if (b.left < r.right && r.left < b.right && b.top < r.bottom && r.top < b.bottom) out.push(`button ${i} hits ${d.className}`) })
          }
          // The gift ribbon is a rotated bar: test the buttons against its centre line, not its big bounding box.
          const band = document.querySelector<HTMLElement>('.scene .band-h')
          if (band && getComputedStyle(band).display !== 'none') {
            const m = new DOMMatrix(getComputedStyle(band).transform)
            const c = band.getBoundingClientRect()
            const cx = c.left + c.width / 2, cy = c.top + c.height / 2
            const nx = -m.b, ny = m.a // unit normal of the bar
            const half = band.offsetHeight / 2
            buttons.forEach((b, i) => {
              const d = [[b.left, b.top], [b.right, b.top], [b.left, b.bottom], [b.right, b.bottom]].map(([x, y]) => (x - cx) * nx + (y - cy) * ny)
              if (Math.min(...d) < half && Math.max(...d) > -half) out.push(`button ${i} hits ribbon`)
            })
          }
          return { count: buttons.length, out }
        })
        expect(hits.count).toBe(3)
        expect(hits.out).toEqual([])
      })
    }
  }
})
