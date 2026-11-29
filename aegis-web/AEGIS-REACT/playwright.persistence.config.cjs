const { defineConfig } = require('playwright/test')

module.exports = defineConfig({
  testDir: './tests',
  testMatch: 'perf-02.persistence.spec.cjs',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    browserName: 'chromium',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  },
  webServer: {
    command:
      'npm run build && npm run preview -- --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
