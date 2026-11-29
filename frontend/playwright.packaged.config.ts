import { defineConfig } from '@playwright/test';

const baseURL = process.env.ELS_PACKAGED_BASE_URL;
if (!baseURL) {
  throw new Error('Set ELS_PACKAGED_BASE_URL to the isolated packaged application URL.');
}

export default defineConfig({
  testDir: './browser',
  testMatch: ['**/packaged-release.spec.ts', '**/lending-release.spec.ts'],
  projects: [{ name: 'chrome-packaged', use: { browserName: 'chromium', channel: process.env.ELS_BROWSER_CHANNEL || undefined } }, { name: 'firefox-packaged', use: { browserName: 'firefox' } }],
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    headless: true,
    trace: 'off',
    video: 'off'
  }
});
