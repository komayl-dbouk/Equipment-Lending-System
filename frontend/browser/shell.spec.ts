import { test, expect } from '@playwright/test';
async function signIn(page: import('@playwright/test').Page) {
  await page.clock.setFixedTime(new Date('2030-06-15T10:00:00Z'));
  await page.route('**/api/equipment', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.route('**/api/loans', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.route('**/api/loans/overdue', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill('synthetic-staff');
  await page.getByLabel('Password').fill('synthetic-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Sign in');
}

const sizes = [
  { name: 'mobile', width: 360, height: 800 },
  { name: 'tablet', width: 768, height: 900 },
  { name: 'desktop', width: 1440, height: 900 }
];

for (const size of sizes) {
  test(`overview has no horizontal overflow at ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await signIn(page);
    await expect(page.getByRole('heading', { name: 'Keep good things moving.' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page).toHaveScreenshot(`overview-${size.width}.png`, { fullPage: true });
  });
}

test('dialog closes with Escape and returns focus', async ({ page }) => {
  await page.goto('/browser/components.html');
  const opener = page.getByRole('button', { name: 'Open a synthetic dialog example' });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});

test('error summary reaches its field and the dialog contains keyboard focus', async ({ page }) => {
  await page.goto('/browser/components.html');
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
  await signIn(page);
  await page.getByRole('link', { name: 'Students', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'We could not prepare this view' })).toBeVisible();
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Equipment', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'We could not prepare this view' })).toHaveCount(0);
});

test('reload clears private state and requires sign-in again', async ({ page }) => {
  await signIn(page); await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
});

test('direct protected and unknown routes require sign-in after a reload', async ({ page }) => {
  await page.goto('/loans');
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await signIn(page);
  await page.goto('/unknown-route');
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
});

for (const width of [360, 768, 1440]) {
  test(`sign-out is reachable at ${width}px and Back cannot restore access`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await page.getByRole('link', { name: 'Equipment', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  });
}
