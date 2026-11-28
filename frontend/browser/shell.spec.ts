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

test('error summary reaches its field and the dialog contains keyboard focus', async ({ page }) => {
  await page.goto('/overview');
  const opener = page.getByRole('button', { name: 'Open a synthetic dialog example' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Shared dialog example' });
  await page.getByRole('link', { name: 'Example field needs attention' }).click();
  await expect(page.getByLabel('Example field', { exact: true })).toBeFocused();
  for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('a failed lazy route does not poison navigation to a healthy route', async ({ page }) => {
  await page.route('**/src/routes/Students.tsx*', route => route.abort());
  await page.goto('/overview');
  await page.getByRole('link', { name: 'Students', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'We could not prepare this view' })).toBeVisible();
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Equipment', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'We could not prepare this view' })).toHaveCount(0);
});

test('retry reloads a failed lazy import and recovers after a transient failure', async ({ page }) => {
  await page.route('**/src/routes/Students.tsx*', route => route.abort(), { times: 1 });
  await page.goto('/students');
  await expect(page.getByRole('heading', { name: 'We could not prepare this view' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Students', exact: true })).toBeVisible();
});

test('direct routes and unknown routes provide usable navigation', async ({ page }) => {
  await page.goto('/loans');
  await expect(page.getByRole('heading', { name: 'Loans', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Loans', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.goto('/unknown-route');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to overview' }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
});
