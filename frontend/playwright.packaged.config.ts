import { defineConfig } from '@playwright/test';

const baseURL = process.env.ELS_PACKAGED_BASE_URL;
if (!baseURL) {
  throw new Error('Set ELS_PACKAGED_BASE_URL to the isolated packaged application URL.');
}

export default defineConfig({
  testDir: './browser',
  testMatch: '**/packaged-release.spec.ts',
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.ELS_BROWSER_CHANNEL || undefined,
    headless: true,
    trace: 'off',
    video: 'off'
  }
});
