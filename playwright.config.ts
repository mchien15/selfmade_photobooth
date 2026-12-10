import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 5173) // one per worktree: running specs at the same time needs different ports

const use = {
  ...devices['Desktop Chrome'],
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
}

export default defineConfig({
  testDir: 'tests/e2e',
  // Another checkout may own the port; a stale server must fail loudly, not be tested.
  // The segmenter warm-up blocks the page for a few seconds after the camera starts, more with parallel software-GL workers.
  expect: { timeout: 10_000 },
  // CI sets E2E_PREVIEW=1 and serves the dist built by an earlier job; local runs keep the dev server.
  reporter: process.env.CI ? [['list'], ['json', { outputFile: 'pw-results/report.json' }]] : 'list', // CI uploads the json to find slow tests
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  webServer: { command: process.env.E2E_PREVIEW ? `pnpm exec vite preview --port ${port} --strictPort` : `pnpm run dev --port ${port} --strictPort`, url: `http://localhost:${port}`, reuseExistingServer: false },
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'laptop-1440', use: { ...use, viewport: { width: 1440, height: 800 } } },
    { name: 'laptop-1366', use: { ...use, viewport: { width: 1366, height: 650 } } },
    { name: 'iphone', use: { ...use, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
})
