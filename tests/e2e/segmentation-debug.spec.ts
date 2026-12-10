import { expect, test } from '@playwright/test'

test('debug shows segmentation timing', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.goto('/debug')
  // AC1: nothing from /mediapipe/ or /models/ until a virtual backdrop needs it.
  expect(requests.filter((u) => /\/(mediapipe|models)\//.test(u))).toEqual([])

  await page.getByRole('button', { name: 'Đo tách nền' }).click()
  const report = page.locator('[data-debug-section="Segmentation"] [data-report]')
  await expect(report).toContainText(/load: \d+ ms/, { timeout: 60_000 })
  await expect(report).toContainText(/segment: [\d.]+ ms avg of 30/)
  await expect(report).toContainText(/model: (longpipe|mediapipe) (landscape|square)/)
  await expect(report).toContainText(/delegate: (gpu|cpu)/)
  await expect(report).toContainText(/mask: \d+x\d+/)
  // The MediaPipe wasm itself pings Google's odml log endpoint; production CSP (connect-src 'self') blocks it. Nothing else may leave.
  const external = requests.filter((u) => !u.startsWith(new URL(page.url()).origin) && !/^(data|blob):/.test(u) && !u.startsWith('https://odml.pa.googleapis.com/'))
  expect(external).toEqual([])

  await page.getByRole('button', { name: 'Xem mask' }).click()
  await expect(page.locator('[data-debug-section="Segmentation"] canvas')).toBeVisible()
})

test('falls back to MediaPipe when onnxruntime cannot start', async ({ page }) => {
  await page.route(/ort-wasm-simd-threaded.*\.wasm/, (route) => route.abort())
  await page.goto('/debug')
  await page.getByRole('button', { name: 'Đo tách nền' }).click()
  const report = page.locator('[data-debug-section="Segmentation"] [data-report]')
  await expect(report).toContainText(/model: mediapipe/, { timeout: 60_000 })
  await expect(report).toContainText(/mask: \d+x\d+/)
})
