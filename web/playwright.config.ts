import { defineConfig, devices } from '@playwright/test';

// The verify/start scripts own server startup, so there is no webServer block.
export default defineConfig({
  testDir: './e2e',
  retries: 0,
  workers: 1,
  forbidOnly: true,
  outputDir: 'test-results/artifacts',
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4200',
    headless: true,
    trace: 'on',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
