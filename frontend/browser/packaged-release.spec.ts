import { expect, test } from '@playwright/test';

const username = process.env.ELS_PACKAGED_STAFF_USER;
const password = process.env.ELS_PACKAGED_STAFF_PASSWORD;

if (!username || !password) {
  throw new Error('Packaged release smoke requires isolated synthetic staff credentials.');
}

test('the packaged application serves only its allowlisted shell and static assets', async ({ request }) => {
  const root = await request.get('/');
  expect(root.status()).toBe(200);
  expect(root.headers()['content-type']).toContain('text/html');
  const html = await root.text();
  const asset = html.match(/\/assets\/[^"']+\.js/)?.[0];
  expect(asset).toBeTruthy();
  const script = await request.get(asset!);
  expect(script.status()).toBe(200);
  expect(asset).toMatch(/-[A-Za-z0-9_-]+\.js$/);
  expect(script.headers()['cache-control']).toContain('max-age=31536000');
  expect(script.headers()['cache-control']).toContain('immutable');
  expect(root.headers()['cache-control']).toContain('no-store');

  for (const route of ['/overview', '/signin', '/equipment', '/students', '/loans']) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(response.headers()['content-type'], route).toContain('text/html');
    const head = await request.head(route);
    expect(head.status(), route).toBe(200);
    expect(await head.text(), route).toBe('');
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
  await expect(page.getByRole('heading', { name: 'Keep good things moving.', exact: true })).toBeVisible();
  const response = await protectedRead;
  expect(response.headers()['content-type']).toContain('application/json');
  const headers = await response.request().allHeaders();
  expect(headers['sec-fetch-site']).toBe('same-origin');
  expect(headers.authorization === 'Basic ' + Buffer.from(`${username}:${password}`, 'utf8').toString('base64')).toBe(true);
});

test('failed sign-in clears the password and successful access belongs to the current tab', async ({ page, context }) => {
  await page.goto('/loans?state=returned');
  await expect(page).toHaveURL(/\/signin$/);
  const passwordField = page.getByLabel('Password', { exact: true });
  const submit = page.getByRole('button', { name: 'Sign in', exact: true });
  await page.getByLabel('Staff username').fill(username);
  await passwordField.fill('wrong-synthetic-password');
  const rejected = page.waitForResponse(response => response.url().endsWith('/api/equipment') && response.status() === 401);
  await submit.click();
  expect((await rejected).headers()['www-authenticate']).toBe('Basic realm="equipment-lending"');
  await expect(page.getByText('Sign-in could not continue')).toBeVisible();
  await expect(passwordField).toHaveValue('');
  await expect(page).toHaveURL(/\/signin$/);

  await passwordField.fill(password);
  await submit.click();
  await expect(page).toHaveURL(/\/loans\?state=returned$/);
  await expect(page.getByRole('heading', { name: 'Every handover, taken care of.', exact: true })).toBeVisible();
  const secondTab = await context.newPage();
  try {
    await secondTab.goto('/loans?state=returned');
    await expect(secondTab.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/loans\?state=returned$/);
  } finally {
    await secondTab.close();
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('the frontend proxy preserves rejection metadata and API errors without writing', async ({ request }) => {
  const authorization = 'Basic ' + Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
  const before = await (await request.get('/api/equipment', { headers: { Authorization: authorization } })).json();
  for (const extra of [
    { Origin: 'https://foreign.example.test', 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'cors' },
    { Cookie: 'untrusted=value' }
  ]) {
    const rejected = await request.post('/api/equipment', { headers: { Authorization: authorization, ...extra }, data: { inventoryCode: 'ELS68-REJECTED', name: 'Rejected synthetic item', category: 'Test', description: null } });
    expect(rejected.status()).toBe(403);
    expect(rejected.headers()['content-type']).toContain('application/json');
    expect((await rejected.json()).code).toBe('BROWSER_REQUEST_REJECTED');
  }
  const jsonWrites = [
    ['POST', '/api/students'], ['PUT', '/api/students/1'],
    ['POST', '/api/equipment'], ['PUT', '/api/equipment/1'],
    ['POST', '/api/loans'], ['POST', '/api/loans/1/return']
  ];
  for (const [method, path] of jsonWrites) {
    const response = await request.fetch(path, {
      method, headers: { Authorization: authorization, 'Content-Type': 'text/plain' }, data: 'synthetic'
    });
    expect(response.status(), `${method} ${path}`).toBe(415);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(await response.json()).toMatchObject({ status: 415, code: 'VALIDATION_FAILED', path, fieldErrors: {} });
  }
  const after = await (await request.get('/api/equipment', { headers: { Authorization: authorization } })).json();
  expect(after).toEqual(before);
});


test('same-origin writes persist, API errors stay JSON, and assets stay bounded', async ({ page, request }) => {
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill(username!);
  await page.getByLabel('Password', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Keep good things moving.' })).toBeVisible();
  const result = await page.evaluate(async ({ username, password }) => {
    const headers = { Authorization: 'Basic ' + btoa(`${username}:${password}`), 'Content-Type': 'application/json' };
    const created = await fetch('/api/equipment', { method: 'POST', credentials: 'omit', headers, body: JSON.stringify({ inventoryCode: 'ELS63-SMOKE', name: 'Packaged Camera', category: 'Media', description: null }) });
    const value = await created.json();
    const stored = await fetch('/api/equipment', { credentials: 'omit', headers });
    const inventory = await stored.json();
    const missing = await fetch('/api/not-a-real-endpoint', { credentials: 'omit', headers });
    const removed = await fetch(`/api/equipment/${value.id}`, { method: 'DELETE', credentials: 'omit', headers });
    const after = await fetch('/api/equipment', { credentials: 'omit', headers });
    const remaining = await after.json();
    return { created: created.status, stored: stored.status, value: inventory.find((item: {id: number}) => item.id === value.id), missing: missing.status, missingType: missing.headers.get('content-type'), removed: removed.status, after: after.status, retained: remaining.some((item: {id: number}) => item.id === value.id) };
  }, { username: username!, password: password! });
  expect(result).toMatchObject({ created: 201, stored: 200, value: { inventoryCode: 'ELS63-SMOKE', name: 'Packaged Camera' }, missing: 404, removed: 204, after: 200, retained: false });
  expect(result.missingType).toContain('application/json');
  const absent = await request.get('/assets/does-not-exist.js');
  expect(absent.status()).toBe(404);
  expect(absent.headers()['content-type']).not.toContain('text/html');
  const html = await (await request.get('/')).text();
  const entry = html.match(/\/assets\/[^"']+\.js/)![0];
  const zlib = await import('node:zlib');
  const compressed = zlib.gzipSync(await (await request.get(entry)).body()).length;
  expect(compressed).toBeLessThanOrEqual(250 * 1024);
  console.log(JSON.stringify({ entryGzipBytes: compressed, initialBudgetKiB: 250, sameOriginCrud: 'passed' }));
});
