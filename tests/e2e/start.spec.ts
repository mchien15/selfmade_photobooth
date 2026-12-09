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
})

test('noel start screen shows the greeting and visible snow', async ({ page }) => {
  await page.goto('/?season=noel')
  await expect(page.getByRole('heading', { name: 'Merry Christmas' })).toBeVisible()
  await expect(page.getByText('mai’s corner', { exact: true })).toBeVisible()
  const snow = page.locator('[data-season-snow]')
  // Flakes must be dark enough to read on the white ground (the old cream colour was invisible).
  await expect
    .poll(() =>
      snow.evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) return d[i]
        return 255
      }),
    )
    .toBeLessThan(150)
})
