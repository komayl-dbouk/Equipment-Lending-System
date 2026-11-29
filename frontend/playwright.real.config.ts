import { defineConfig } from '@playwright/test';

if (!process.env.ELS_REAL_STAFF_USER || !process.env.ELS_REAL_STAFF_PASSWORD || !process.env.ELS_REAL_DB_CONTAINER) {
  throw new Error('Provide isolated synthetic backend credentials and database container for real API tests.');
}
export default defineConfig({
  testDir: './browser', testMatch: ['**/real-api.spec.ts', '**/equipment-real.spec.ts'], workers: 1, retries: 0, timeout: 60_000,
  use: { baseURL: 'http://127.0.0.1:14132', headless: true, trace: 'off', video: 'off' },
  projects: [
    { name: 'chrome-real', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'firefox-real', use: { browserName: 'firefox' } }
  ].filter(project => !process.env.ELS_REAL_BROWSER_PROJECT || project.name === process.env.ELS_REAL_BROWSER_PROJECT),
  webServer: [
    { command: `"${process.execPath}" ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port 14132 --strictPort`, url: 'http://127.0.0.1:14132', reuseExistingServer: false, env: { ELS_API_TARGET: 'http://127.0.0.1:18132' } },
    { command: `"${process.execPath}" ./browser/attack-origin.mjs`, url: 'http://127.0.0.1:14133', reuseExistingServer: false }
  ]
});
