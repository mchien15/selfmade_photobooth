import { expect, test } from '@playwright/test'

const report = (page: import('@playwright/test').Page) => page.locator('[data-debug-section="Camera"] [data-report]')

test('camera starts after button press', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __gum: unknown[] }
    w.__gum = []
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = (c) => (w.__gum.push(c), orig(c))
  })
  await page.goto('/debug')
  await page.getByRole('button', { name: 'Bật camera' }).click()
  await expect(report(page)).toContainText(/videoWidth×videoHeight: \d+×\d+/, { timeout: 3000 })
  const video = page.locator('[data-debug-section="Camera"] video')
  await expect(video).toHaveAttribute('playsinline', '')
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
  const [c] = (await page.evaluate(() => (window as unknown as { __gum: { video: object }[] }).__gum)) as { video: Record<string, unknown> }[]
  expect(c.video).toMatchObject({ width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: 'user' })
  expect(c.video).not.toHaveProperty('aspectRatio')
})

test('debug camera section lists capabilities', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __copied: string }
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void (w.__copied = t) } })
  })
  await page.goto('/debug')
  await page.getByRole('button', { name: 'Bật camera' }).click()
  await expect(report(page)).toContainText(/videoWidth×videoHeight: \d+×\d+/)
  await page.getByRole('button', { name: 'Sao chép kết quả' }).click()
  await expect(page.getByText('Đã sao chép')).toBeVisible()
  const text = await page.evaluate(() => (window as unknown as { __copied: string }).__copied)
  for (const key of ['userAgent:', 'inapp-spy:', 'isSecureContext:', 'cameraError:', 'videoWidth×videoHeight:', 'devices:', 'navigator.canShare', 'capabilities:', 'settings:', 'supportedConstraints:', 'inner:']) {
    expect(text).toContain(key)
  }
})

test('photo upload returns bitmaps for image files', async ({ page }) => {
  await page.goto('/debug')
  const png = await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 6
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
    return [...new Uint8Array(await blob.arrayBuffer())]
  })
  const image = (name: string) => ({ name, mimeType: 'image/png', buffer: Buffer.from(png) })
  const input = page.locator('[data-photo-upload] input')
  await input.setInputFiles([image('a.png'), image('b.png'), { name: 'n.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }])
  await expect(report(page)).toContainText('upload: 2 ảnh 8×6, 8×6')

  const zone = page.locator('[data-photo-upload]')
  const dt = await page.evaluateHandle((bytes) => {
    const d = new DataTransfer()
    d.items.add(new File([new Uint8Array(bytes)], 'c.png', { type: 'image/png' }))
    d.items.add(new File(['x'], 'n.txt', { type: 'text/plain' }))
    return d
  }, png)
  await zone.dispatchEvent('drop', { dataTransfer: dt })
  await expect(report(page)).toContainText('upload: 1 ảnh 8×6')
})
