import { defineConfig, devices } from '@playwright/test'

const BACKEND_URL = 'http://localhost:3000'
const FRONTEND_URL = 'http://localhost:5173'

/**
 * E2E-конфигурация: поднимает реальный backend и frontend (dev-серверы),
 * тесты ходят в живой API — без подмены ответов (требование тикета #11).
 */
export default defineConfig({
  testDir: './tests',
  // Сценарий последовательный: шаги зависят друг от друга (создание → отмена)
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: FRONTEND_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run dev',
      cwd: '../backend',
      url: `${BACKEND_URL}/api/event-types`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm run dev',
      cwd: '../frontend',
      url: FRONTEND_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
})
