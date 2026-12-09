import { expect, test } from '@playwright/test'

test('debug pipeline section reports mode and fps', async ({ page }) => {
  await page.goto('/debug')
  await page.getByRole('button', { name: 'Đo pipeline' }).click()
  const report = page.locator('[data-debug-section="Pipeline"] [data-report]')
  await expect(report).toContainText('mode: webgl2', { timeout: 60_000 })
  await expect(report).toContainText(/max texture: \d+/)
  await expect(report).toContainText(/smoothing on: [\d.]+ fps/)
  await expect(report).toContainText(/smoothing off: [\d.]+ fps/)
  await expect(report).toContainText(/holiday glow on: [\d.]+ fps/)
  await expect(report).toContainText(/export \d+x\d+: [\d.]+ ms/)
  await expect(report).toContainText(/preview vs export: max channel diff [\d.]+/)
})

test('?nowebgl forces the basic pipeline', async ({ page }) => {
  await page.goto('/debug?nowebgl')
  await page.getByRole('button', { name: 'Đo pipeline' }).click()
  await expect(page.locator('[data-debug-section="Pipeline"] [data-report]')).toContainText('mode: basic', { timeout: 60_000 })
})
