import { expect, test } from '@playwright/test';

const username = process.env.ELS_PACKAGED_STAFF_USER;
const password = process.env.ELS_PACKAGED_STAFF_PASSWORD;

if (!username || !password) {
  throw new Error('Packaged release smoke requires isolated synthetic staff credentials.');
}

test('the packaged application serves only its allowlisted shell and static assets', async ({ page, request }) => {
  const root = await request.get('/');
  expect(root.status()).toBe(200);
  expect(root.headers()['content-type']).toContain('text/html');
  const html = await root.text();
  const asset = html.match(/\/assets\/[^"']+\.js/)?.[0];
  expect(asset).toBeTruthy();
  expect((await request.get(asset!)).status()).toBe(200);

  for (const route of ['/overview', '/signin', '/equipment', '/students', '/loans']) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(response.headers()['content-type'], route).toContain('text/html');
  }
  expect((await request.get('/not-an-allowlisted-route')).status()).toBe(401);
  const api = await request.get('/api/equipment');
  expect(api.status()).toBe(401);
  expect(api.headers()['content-type']).toContain('application/json');
});

test('a real same-origin sign-in reaches the protected JSON API', async ({ page }) => {
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const protectedRead = page.waitForResponse(response =>
    response.url().endsWith('/api/equipment') && response.status() === 200);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  const response = await protectedRead;
  expect(response.headers()['content-type']).toContain('application/json');
  const headers = await response.request().allHeaders();
  expect(headers['sec-fetch-site']).toBe('same-origin');
  expect(headers.authorization).toBe('Basic ' + Buffer.from(`${username}:${password}`, 'utf8').toString('base64'));
});
