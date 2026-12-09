import { expect, test } from '@playwright/test'

test('downloads jpeg with dated file name', async ({ page }) => {
  await page.goto('/debug')
  const downloadPromise = page.waitForEvent('download')
  await page.locator('[data-debug-section="Share"]').getByRole('button', { name: 'Tải ảnh' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^photobooth-\d{8}-\d{6}\.jpg$/)
  const path = await download.path()
  const { readFileSync } = await import('node:fs')
  const bytes = readFileSync(path)
  expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8])
  // JPEG SOF0/SOF2 marker holds height then width
  const sof = bytes.findIndex((b, i) => b === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2))
  expect([bytes.readUInt16BE(sof + 7), bytes.readUInt16BE(sof + 5)]).toEqual([800, 1200])
})
