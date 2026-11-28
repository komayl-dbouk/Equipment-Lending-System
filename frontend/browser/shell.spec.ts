import { test, expect } from '@playwright/test';

const sizes = [
  { name: 'mobile', width: 360, height: 800 },
  { name: 'tablet', width: 768, height: 900 },
  { name: 'desktop', width: 1440, height: 900 }
];

for (const size of sizes) {
  test(`overview has no horizontal overflow at ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/overview');
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page).toHaveScreenshot(`overview-${size.width}.png`, { fullPage: true });
  });
}

test('dialog closes with Escape and returns focus', async ({ page }) => {
  await page.goto('/overview');
  const opener = page.getByRole('button', { name: 'Open a synthetic dialog example' });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});
