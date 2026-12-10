import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { fastCountdown } from './fast-countdown'

const frame = JSON.parse(readFileSync('src/content/noel/frames/02-santas-list/frame.json', 'utf8')) as { width: number; height: number; slots: { shotIndex?: number }[] }
const shotCount = new Set(frame.slots.map((s, i) => s.shotIndex ?? i)).size

/** Small colored PNGs, for the phone project where the fake camera does not play. */
async function photos(page: Page, count: number) {
  const urls = await page.evaluate((n) => Array.from({ length: n }, (_, i) => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 240
    const ctx = c.getContext('2d')!
    ctx.fillStyle = ['#c0392b', '#2980b9', '#27ae60'][i % 3]
    ctx.fillRect(0, 0, 320, 240)
    return c.toDataURL('image/png')
  }), count)
  return urls.map((u, i) => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }))
}

let t0 = Date.now()
let pg: Page
const lap = async (l: string) => console.log(`LAP ${l} ${Date.now() - t0}ms busy=${await pg.evaluate(() => (window as any).__busy ?? -1)}ms maxTask=${await pg.evaluate(() => (window as any).__max ?? -1)}ms`)

async function shootAll(page: Page) {
  await page.getByRole('radio', { name: '3 giây' }).click()
  const keep = page.getByRole('button', { name: /^(Chụp tiếp|Xong)$/ })
  for (let i = 0; i < shotCount; i++) {
    if (i === 0) await page.getByRole('button', { name: /^Chụp( Space)?$/ }).click() // later shots start from Chụp tiếp
    await expect(keep).toBeFocused({ timeout: 20_000 })
    await lap(`shot ${i} frozen`)
    if (i === 0) {
      await page.getByRole('button', { name: 'Chụp lại', exact: true }).click() // retake the first shot once
      await expect(keep).toBeFocused({ timeout: 20_000 })
      await lap('retake frozen')
    }
    await keep.click()
  }
}

for (const season of ['noel', 'none']) {
  test(`full flow from start to saved jpeg (season ${season})`, async ({ page, isMobile }) => {
    test.slow() // real 3 s countdowns, slow on software WebGL
    await fastCountdown(page)
    pg = page
    await page.addInitScript(() => { (window as any).__busy = 0; (window as any).__max = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { (window as any).__busy += e.duration; (window as any).__max = Math.max((window as any).__max, e.duration) })).observe({ entryTypes: ['longtask'] }) })
    t0 = Date.now()
    await page.goto(`/?season=${season}`)
    await lap('loaded')
    await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
    const tip = page.getByRole('dialog', { name: 'Mẹo trước khi chụp' })
    if (await tip.isVisible()) await tip.getByRole('button', { name: 'Đã hiểu' }).click()
    await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
    await lap('camera live')

    await page.getByRole('radio', { name: 'Khung', exact: true }).check({ force: true })
    await page.getByRole('radiogroup', { name: 'Khung' }).getByRole('radio', { name: /Santa's List/ }).check({ force: true })
    await page.getByRole('radio', { name: 'Phông', exact: true }).check({ force: true })
    await page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio', { name: /Caro đỏ rượu/ }).check({ force: true })
    await lap('options picked')

    if (isMobile) await page.locator('input[type=file]').setInputFiles(await photos(page, shotCount)) // the fake camera does not play on the iPhone project
    else await shootAll(page)

    // Review: name with diacritics and NICE, then save.
    const review = page.getByLabel('Tên')
    await expect(review).toBeVisible()
    await lap('review shown')
    await review.fill('Nguyễn Thị Ánh')
    await page.getByRole('radiogroup', { name: 'Naughty hay Nice?' }).getByRole('radio', { name: 'NICE' }).check({ force: true })
    await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
    await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 15_000 })
    await lap('result shown')

    if (isMobile) {
      await expect(page.locator('[data-primary="true"]')).toBeEnabled()
      return
    }
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Tải ảnh', exact: true }).click()
    const download = await downloadPromise
    await lap('downloaded')
    expect(download.suggestedFilename()).toMatch(/^maiscorner-\d{8}-\d{6}\.jpg$/)
    const bytes = readFileSync((await download.path())!)
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8])
    // JPEG SOF0/SOF2 marker holds height then width
    const sof = bytes.findIndex((b, i) => b === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2))
    expect([bytes.readUInt16BE(sof + 7), bytes.readUInt16BE(sof + 5)]).toEqual([frame.width, frame.height])
  })
}
