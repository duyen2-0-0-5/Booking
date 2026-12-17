import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 3100)

/**
 * Chạy với bản build thật (`next start`): mock giữ dữ liệu trong bộ nhớ của 1 tiến trình,
 * nên các test chạy tuần tự (workers: 1) và tự seed lại dữ liệu trước mỗi test.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'vi-VN',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    // Tuỳ chọn: dùng Chromium có sẵn trên máy thay vì `playwright install`
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: `pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    env: { MOCK_ALLOW_CONFIG: 'true' },
    reuseExistingServer: false,
  },
})
