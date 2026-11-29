import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const username = process.env.ELS_REAL_STAFF_USER!;
const password = process.env.ELS_REAL_STAFF_PASSWORD!;
const container = process.env.ELS_REAL_DB_CONTAINER!;
const dbUser = process.env.ELS_REAL_DB_USER!;
const authorization = 'Basic ' + Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
function sql(query: string): string {
  return execFileSync('docker', ['exec', container, 'psql', '-U', dbUser, '-d', 'els_pr32_browser', '-At', '-c', query], { encoding: 'utf8' }).trim();
}
function clean() {
  sql("DELETE FROM loan WHERE student_id IN (SELECT id FROM student WHERE email LIKE 'els56.real.%@example.test'); DELETE FROM equipment WHERE inventory_code LIKE 'ELS56REAL%'; DELETE FROM student WHERE email LIKE 'els56.real.%@example.test';");
}
async function signIn(page: Page) {
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Keep good things moving.', exact: true })).toBeVisible();
}
test.beforeEach(clean);
test.afterEach(clean);

test('real credentials, explicit headers, mobile sign-out and reload/Back clearing', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill('deliberately-wrong-synthetic');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Sign in again');
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  const response = page.waitForResponse(r => r.url().endsWith('/api/equipment') && r.status() === 200);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const protectedRead = await response;
  expect(protectedRead.headers()['content-type']).toContain('application/json');
  const requestHeaders = await protectedRead.request().allHeaders();
  expect(requestHeaders.authorization === authorization).toBe(true);
  expect(requestHeaders['sec-fetch-site']).toBe('same-origin');
  expect(requestHeaders.cookie).toBeUndefined();
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  expect(page.url()).not.toContain(username);
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await signIn(page); await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
});

test('lossless borrow/return writes match independent SQL and preserve history', async ({ page }) => {
  sql("INSERT INTO student(id,name,email) VALUES (9223372036854775807,'ELS56 Real Borrower','els56.real.borrower@example.test'); INSERT INTO equipment(id,inventory_code,name,category) VALUES (9007199254740993,'ELS56REAL-CAMERA','ELS56 Camera','Media');");
  await signIn(page);
  const posted: string[] = [];
  page.on('request', request => { if (request.method() === 'POST' && request.url().endsWith('/api/loans')) posted.push(request.postData() ?? ''); });
  const result = await page.evaluate(async () => {
    const { apiMutate } = await import('/src/shared/api/client.ts');
    const { loan } = await import('/src/shared/api/contracts.ts');
    const { id, idToken } = await import('/src/shared/api/ids.ts');
    const { cache } = await import('/src/shared/api/cache.ts');
    cache.set('loans:history', ['old']);
    const created = await apiMutate('POST', '/api/loans', { studentId: idToken(id('9223372036854775807')), equipmentId: idToken(id('9007199254740993')), borrowingDate: '2030-06-15', dueDate: '2030-06-22' }, loan, { invalidate: ['equipment:', 'loans:'] });
    const invalidated = cache.get('loans:history') === undefined;
    const returned = await apiMutate('POST', `/api/loans/${created.id}/return`, { returnDate: '2030-06-16' }, loan, { invalidate: ['equipment:', 'loans:'] });
    let duplicate = '';
    try { await apiMutate('POST', `/api/loans/${created.id}/return`, { returnDate: '2030-06-17' }, loan, { invalidate: ['loans:'] }); } catch (e) { duplicate = (e as { detail: { code: string } }).detail.code; }
    return { created, returned, duplicate, invalidated };
  });
  expect(result.created.studentId).toBe('9223372036854775807');
  expect(result.created.equipmentId).toBe('9007199254740993');
  expect(result.returned.id).toBe(result.created.id);
  expect(result.duplicate).toBe('LOAN_ALREADY_RETURNED'); expect(result.invalidated).toBe(true);
  expect(posted).toHaveLength(1);
  expect(posted[0]).toContain('"studentId":9223372036854775807');
  expect(posted[0]).toContain('"equipmentId":9007199254740993');
  expect(sql("SELECT student_id::text || '|' || equipment_id::text || '|' || borrowing_date::text || '|' || due_date::text || '|' || return_date::text FROM loan WHERE student_id=9223372036854775807")).toBe('9223372036854775807|9007199254740993|2030-06-15|2030-06-22|2030-06-16');
});

test('a response lost after a real commit is uncertain and never replayed', async ({ page }) => {
  await signIn(page); let attempts = 0;
  await page.route('**/api/students', async route => {
    attempts++;
    const response = await route.fetch({ headers: { ...await route.request().allHeaders(), Origin: 'http://127.0.0.1:14132', 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors' } });
    expect(response.status()).toBe(201);
    await route.abort('failed');
  });
  const code = await page.evaluate(async () => {
    const { apiMutate } = await import('/src/shared/api/client.ts');
    const { student } = await import('/src/shared/api/contracts.ts');
    try { await apiMutate('POST', '/api/students', { name: 'ELS56 Unknown', email: 'els56.real.unknown@example.test' }, student, { invalidate: ['students:'] }); }
    catch (e) { return (e as { detail: { code: string } }).detail.code; }
  });
  expect(code).toBe('WRITE_OUTCOME_UNKNOWN'); expect(attempts).toBe(1);
  expect(sql("SELECT count(*) FROM student WHERE email='els56.real.unknown@example.test'")).toBe('1');
});

test('native JSON remains compatible and real same-site/cross-site/null-origin attacks cannot write', async ({ page, request }) => {
  const native = await request.post('http://127.0.0.1:18132/api/students', { headers: { Authorization: authorization }, data: { name: 'ELS56 Native', email: 'els56.real.native@example.test' } });
  expect(native.status()).toBe(201);
  const before = sql('SELECT count(*) FROM student');
  for (const host of ['127.0.0.1', 'localhost']) {
    await page.goto(`http://${host}:14133`);
    await page.setContent('<form method="POST" action="http://127.0.0.1:14132/api/students"><input name="name" value="Blocked"><input name="email" value="els56.real.attack@example.test"><button>Submit test form</button></form>');
    const response = page.waitForResponse(r => r.url().endsWith('/api/students'));
    await page.getByRole('button', { name: 'Submit test form' }).click();
    const rejected = await response;
    expect(rejected.status()).toBe(403);
    const headers = await rejected.request().allHeaders();
    expect(headers['sec-fetch-site']).toBe(host === '127.0.0.1' ? 'same-site' : 'cross-site');
    expect(sql('SELECT count(*) FROM student')).toBe(before);
  }
  await page.goto('http://127.0.0.1:14133');
  await page.evaluate(() => { const frame = document.createElement('iframe'); frame.sandbox.add('allow-scripts', 'allow-forms'); frame.srcdoc = '<form method="POST" action="http://127.0.0.1:14132/api/students"><input name="name" value="Blocked"></form>'; document.body.append(frame); });
  const form = page.frameLocator('iframe').locator('form');
  await form.waitFor();
  const nullOrigin = page.waitForResponse(r => r.url().endsWith('/api/students'));
  await form.evaluate(element => (element as HTMLFormElement).submit());
  const rejected = await nullOrigin;
  expect(rejected.status()).toBe(403);
  expect((await rejected.request().allHeaders()).origin).toBe('null');
  expect(sql('SELECT count(*) FROM student')).toBe(before);
});

test('ambient HTTP authentication cannot restore an application signed out with omit', async ({ browser }) => {
  const context = await browser.newContext({ httpCredentials: { username, password } });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:14132/signin');
    const ambient = await page.evaluate(async () => (await fetch('/api/equipment', { credentials: 'include' })).status);
    expect(ambient).toBe(200);
    const omitted = await page.evaluate(async () => (await fetch('/api/equipment', { credentials: 'omit' })).status);
    expect(omitted).toBe(401);
    await signIn(page);
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    const cleared = await page.evaluate(async () => {
      const { auth } = await import('/src/shared/api/auth.ts');
      const { apiGet, equipmentList } = await import('/src/shared/api/client.ts');
      try { await apiGet('/api/equipment', equipmentList); } catch (e) { return { signedIn: auth.signedIn(), code: (e as { detail: { code: string } }).detail.code }; }
    });
    expect(cleared).toEqual({ signedIn: false, code: 'UNAUTHORIZED' });
  } finally { await context.close(); }
});
