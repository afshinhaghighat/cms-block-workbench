import { defineConfig, devices } from '@playwright/test';

// Serves the built site (npm run demo:build) under the GitHub Pages base path.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4322/cms-block-workbench/', trace: 'off' },
  webServer: {
    command: 'node scripts/serve.mjs 4322',
    url: 'http://localhost:4322/cms-block-workbench/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
