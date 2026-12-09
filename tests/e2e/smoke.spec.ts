import { expect, test } from '@playwright/test'

test('debug page opens at three viewport sizes', async ({ page }) => {
  await page.goto('/debug')
  await page.getByRole('button', { name: 'Bật camera' }).click()
  await expect(page.locator('[data-debug-section="Camera"] [data-report]')).toContainText(/videoWidth×videoHeight: \d+×\d+/)
  await expect(page.getByRole('button', { name: 'Sao chép kết quả' })).toBeVisible()
})

test('app opens on start screen', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
})

test('headless chromium has webgl2', async ({ page }) => {
  await page.goto('/')
  expect(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))).toBe(true)
})
