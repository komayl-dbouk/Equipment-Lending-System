import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './browser',
  testIgnore: ['**/real-api.spec.ts', '**/overview-real.spec.ts', '**/equipment-real.spec.ts', '**/packaged-release.spec.ts', '**/lending-release.spec.ts'],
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
    reuseExistingServer: false,
    timeout: 15_000
  }
});
