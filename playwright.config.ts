import { defineConfig, devices } from '@playwright/test';

// Not Astro's default 4321, so a running `pnpm dev` is never mistaken for the build under test.
const port = 4330;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // The planet close-up is heavy on the software GPU test browsers use; too many at once starve it.
  workers: 6,
  use: {
    baseURL: `http://localhost:${port}`,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] } },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${port}`,
    url: `http://localhost:${port}/tr/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
