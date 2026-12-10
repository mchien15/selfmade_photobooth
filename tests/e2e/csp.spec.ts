import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const photo = (i: number) => ({ name: `t${i}.webp`, mimeType: 'image/webp', buffer: readFileSync(`src/season/assets/teddy-${(i % 3) + 1}.webp`) })

test('start, capture with a backdrop and result raise no CSP violation', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1440', 'one laptop run is enough')
  test.slow()
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] }
    w.__csp = []
    document.addEventListener('securitypolicyviolation', (e) => w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`))
  })
  const answer = await page.goto('/?season=noel')
  test.skip(!answer?.headers()['content-security-policy'], 'the dev server sends no CSP: run with E2E_PREVIEW=1')
  const requested: string[] = []
  page.on('request', (r) => requested.push(r.url())) // includes the segmentation worker's requests

  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  const tip = page.getByRole('dialog', { name: 'Mẹo trước khi chụp' })
  if (await tip.isVisible()) await tip.getByRole('button', { name: 'Đã hiểu' }).click()
  await expect(page.getByRole('button', { name: /^Chụp/ })).toBeEnabled()
  await page.getByRole('radio', { name: 'Phông', exact: true }).check({ force: true })
  await page.getByRole('radiogroup', { name: 'Phông' }).getByRole('radio').nth(1).check({ force: true })
  await expect(page.getByText('Đang chuẩn bị phông...')).toBeHidden({ timeout: 30_000 })
  await page.locator('input[type=file]').setInputFiles([0, 1, 2, 3].map(photo))
  await page.getByRole('button', { name: 'Xong, lưu ảnh' }).click()
  await expect(page.getByRole('img', { name: 'Ảnh đã in' })).toBeVisible({ timeout: 20_000 })

  expect(requested.some((u) => u.includes('/models/longpipe/'))).toBe(true) // the cutout really ran under the policy, not the fallback
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([])
})
