import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './browser',
  testIgnore: ['**/real-api.spec.ts', '**/equipment-real.spec.ts'],
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    viewport: { width: 1440, height: 900 },
    channel: process.env.ELS_BROWSER_CHANNEL || undefined
  },
  webServer: {
    command: `"${process.execPath}" ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4173`,
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: process.env.ELS_BROWSER_REUSE_SERVER === '1',
    timeout: 15_000
  }
});
