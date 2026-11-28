import { test, expect, type Page, type Response as BrowserResponse } from '@playwright/test';
import { parse, isLosslessNumber } from 'lossless-json';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { sql } from './sql';

const user = process.env.ELS_REAL_STAFF_USER!, password = process.env.ELS_REAL_STAFF_PASSWORD!;
const precise = '9007199254740993', maximum = '9223372036854775807';
function literal(text: string) { return "'" + text.replaceAll("'", "''") + "'"; }
function clean() { sql("DELETE FROM student WHERE email LIKE 'els58.real.%';"); }
function seed(name: string, email: string, id?: string): string {
  return sql(`INSERT INTO student(${id ? 'id,' : ''}name,email) VALUES (${id ? id + ',' : ''}${literal(name)},${literal(email)}) RETURNING id::text`);
}
function snapshot() { return sql('SELECT COALESCE(json_agg(s ORDER BY id),\'[]\'::json)::text FROM student s'); }
function stored(id: string) { return sql(`SELECT id::text || '|' || name || '|' || email FROM student WHERE id=${id}`); }
async function studentResponse(response: BrowserResponse) {
  const value = parse(await response.text()) as Record<string, unknown>;
  expect(Object.keys(value).sort()).toEqual(['email', 'id', 'name']);
  expect(isLosslessNumber(value.id)).toBe(true);
  return { id: (value.id as { value: string }).value, name: value.name as string, email: value.email as string };
}
async function enter(page: Page) {
  await page.goto('/signin'); await page.getByLabel('Staff username').fill(user);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Students', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The people behind every loan.');
}
async function search(page: Page, query: string) {
  const response = page.waitForResponse(r => {
    const url = new URL(r.url()); return url.pathname === '/api/students' && r.request().method() === 'GET' && url.searchParams.get('q') === query.trim();
  });
  await page.getByLabel('Find a borrower by name or email').fill(query);
  await response;
}
test.beforeEach(clean); test.afterEach(clean);

test('registration and editing commit exact normalized values and invalidate related views', async ({ page }) => {
  await enter(page); await page.getByRole('button', { name: 'Register student', exact: true }).click();
  const dialog = page.getByRole('dialog'); await dialog.getByLabel('Student name').fill(' Els58 New Borrower ');
  await dialog.getByLabel('Email address').fill(' ELS58.REAL.NEW@EXAMPLE.TEST ');
  const createdResponse = page.waitForResponse(r => r.url().endsWith('/api/students') && r.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click();
  const created = await studentResponse(await createdResponse);
  expect(created).toEqual({ id: created.id, name: 'Els58 New Borrower', email: 'els58.real.new@example.test' });
  expect(stored(created.id)).toBe(`${created.id}|Els58 New Borrower|els58.real.new@example.test`);
  await expect(page.getByRole('region', { name: 'Selected borrower' })).toContainText('Els58 New Borrower');
  await search(page, 'New Borrower');
  await page.evaluate(async () => { const { cache } = await import('/src/shared/api/cache.ts'); for (const key of ['students:lookup:old','student:old','loans:labels','overdue:list','overview:counts']) cache.set(key, 'stale'); });
  await page.getByRole('button', { name: 'Edit Els58 New Borrower', exact: true }).click();
  await dialog.getByLabel('Student name').fill(' Els58 Updated Borrower '); await dialog.getByLabel('Email address').fill(' ELS58.REAL.EDITED@EXAMPLE.TEST ');
  const updateResponse = page.waitForResponse(r => r.request().method() === 'PUT');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click();
  const updated = await studentResponse(await updateResponse);
  expect(updated).toEqual({ id: created.id, name: 'Els58 Updated Borrower', email: 'els58.real.edited@example.test' });
  expect(stored(created.id)).toBe(`${created.id}|Els58 Updated Borrower|els58.real.edited@example.test`);
  await expect(page.getByRole('heading', { name: 'No matching students' })).toBeVisible();
  await expect(page.getByLabel('Find a borrower by name or email')).toHaveValue('New Borrower');
  await expect(page.getByRole('region', { name: 'Selected borrower' })).toContainText('els58.real.edited@example.test');
  expect(await page.evaluate(async () => { const { cache } = await import('/src/shared/api/cache.ts'); return ['students:lookup:old','student:old','loans:labels','overdue:list','overview:counts'].every(key => cache.get(key) === undefined); })).toBe(true);
  const identity = await page.evaluate(async () => (await import('/src/features/students/selection.ts')).borrowerSelection.snapshot()?.id);
  expect(identity).toBe(created.id);
  await page.getByRole('button', { name: 'Edit details', exact: true }).click();
  await expect(dialog.getByLabel('Email address')).toHaveValue('els58.real.edited@example.test');
  await dialog.getByLabel('Email address').fill(' ELS58.REAL.EDITED@EXAMPLE.TEST ');
  const selfUpdate = page.waitForResponse(r => r.request().method() === 'PUT');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click(); expect((await selfUpdate).status()).toBe(200);
  expect(stored(created.id)).toBe(`${created.id}|Els58 Updated Borrower|els58.real.edited@example.test`);
});

test('literal searches, tied-name order, exact IDs, pagination boundaries and empty matches use real rows', async ({ page }) => {
  for (let i = 0; i < 21; i++) seed(`Els58 Row ${String(i).padStart(2, '0')}`, `els58.real.row${i}@example.test`);
  seed('ELS58 Tied', 'els58.real.precise@example.test', precise); seed('els58 tied', 'els58.real.maximum@example.test', maximum);
  seed('Els58 50% item', 'els58.real.percent@example.test'); seed('Els58 500 item', 'els58.real.counterpercent@example.test');
  seed('Els58 under_score', 'els58.real.underscore@example.test'); seed('Els58 underXscore', 'els58.real.counterunderscore@example.test');
  const before = snapshot(); await enter(page); await expect(page.locator('.students-total')).toContainText('27 students in the directory');
  expect(await page.locator('.student-table tbody tr').count()).toBe(20);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('.students-total')).toContainText('Page 2 of 2'); expect(await page.locator('.student-table tbody tr').count()).toBe(7);
  await search(page, 'els58 tied'); await expect(page.locator('.student-table tbody tr')).toHaveCount(2);
  expect(await page.locator('.student-name').allTextContents()).toEqual(['ELS58 Tied','els58 tied']);
  const preciseDetail = page.waitForResponse(r => r.url().endsWith(`/api/students/${precise}`));
  await page.getByRole('button', { name: 'Select borrower ELS58 Tied', exact: true }).click();
  expect((await studentResponse(await preciseDetail)).id).toBe(precise);
  const detail = page.waitForResponse(r => r.url().endsWith(`/api/students/${maximum}`));
  await page.getByRole('button', { name: 'Select borrower els58 tied', exact: true }).click();
  expect((await studentResponse(await detail)).id).toBe(maximum);
  expect(await page.evaluate(async () => (await import('/src/features/students/selection.ts')).borrowerSelection.snapshot()?.id)).toBe(maximum);
  await page.getByRole('button', { name: 'Edit els58 tied', exact: true }).click();
  const edit = page.getByRole('dialog'); await expect(edit.getByLabel('Student name')).toHaveValue('els58 tied');
  await edit.getByLabel('Student name').fill(' els58 tied '); await edit.getByLabel('Email address').fill(' ELS58.REAL.MAXIMUM@EXAMPLE.TEST ');
  const exactPut = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(`/api/students/${maximum}`));
  await edit.getByRole('button', { name: 'Save changes', exact: true }).click(); expect((await studentResponse(await exactPut)).id).toBe(maximum);
  expect(stored(maximum)).toBe(`${maximum}|els58 tied|els58.real.maximum@example.test`);
  await search(page, '50%'); await expect(page.locator('.student-table tbody tr')).toHaveCount(1); await expect(page.getByRole('button', { name: 'Els58 50% item', exact: true })).toBeVisible();
  await search(page, 'er_'); await expect(page.locator('.student-table tbody tr')).toHaveCount(1); await expect(page.getByRole('button', { name: 'Els58 under_score', exact: true })).toBeVisible();
  await search(page, 'els58 tied'); await page.getByLabel('Page number').fill('10001'); await page.getByRole('button', { name: 'Go', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'This page has no students' })).toBeVisible(); await expect(page.locator('.students-total')).toContainText('2 matching students');
  await search(page, 'there-is-no-els58-match'); await expect(page.getByRole('heading', { name: 'No matching students' })).toBeVisible();
  let shortReads = 0; page.on('request', request => { const url = new URL(request.url()); if (url.pathname === '/api/students' && url.searchParams.get('q') === 'x') shortReads++; });
  await page.getByLabel('Find a borrower by name or email').fill('x'); await expect(page.getByRole('heading', { name: 'Refine your search' })).toBeVisible();
  await page.getByLabel('Find a borrower by name or email').fill('y'.repeat(255)); await expect(page.getByText('Use at most 254 characters, including spaces.', { exact: true }).first()).toBeVisible();
  expect(shortReads).toBe(0); expect(snapshot()).toBe(before);
  const boundaries = await page.evaluate(async () => {
    const { apiGet } = await import('/src/shared/api/client.ts'); const { studentPage } = await import('/src/shared/api/contracts.ts');
    const results: Array<string | number> = [];
    for (const path of ['/api/students?page=0&size=1','/api/students?page=10000&size=50','/api/students?page=10001&size=20','/api/students?size=51','/api/students?q=x']) {
      try { const data = await apiGet(path, studentPage); results.push(`${data.items.length}|${data.totalElements}|${data.totalPages}`); }
      catch (error) { results.push((error as { detail: { status: number } }).detail.status); }
    } return results;
  });
  expect(boundaries).toEqual(['1|27|27','0|27|1',400,400,400]); expect(snapshot()).toBe(before);
});

test('duplicate email, raw limits, invalid email and missing records retain drafts and reject without writes', async ({ page }) => {
  const existing = seed('Els58 Existing', 'els58.real.duplicate@example.test');
  seed('Els58 Other', 'els58.real.other@example.test'); await enter(page);
  await page.getByRole('button', { name: 'Register student', exact: true }).click(); const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Student name').fill(' Draft Name '); await dialog.getByLabel('Email address').fill(' ELS58.REAL.DUPLICATE@EXAMPLE.TEST ');
  const before = snapshot(), conflict = page.waitForResponse(r => r.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click(); expect((await conflict).status()).toBe(409);
  await expect(dialog.getByRole('alert')).toContainText('already registered'); await expect(dialog.getByLabel('Email address')).toHaveValue(' ELS58.REAL.DUPLICATE@EXAMPLE.TEST ');
  await expect(dialog.getByRole('alert').locator('..')).toBeFocused(); expect(snapshot()).toBe(before);
  await dialog.getByLabel('Email address').fill('not-an-email'); const invalid = page.waitForResponse(r => r.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click(); expect((await invalid).status()).toBe(400); expect(snapshot()).toBe(before);
  await dialog.getByLabel('Student name').fill('Valid'.padEnd(121)); await dialog.getByLabel('Email address').fill('els58.real.valid@example.test');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click(); await expect(dialog.getByLabel('Student name')).toHaveAccessibleDescription('Up to 120 characters, including spaces. Use at most 120 characters, including spaces.'); expect(snapshot()).toBe(before);
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Edit Els58 Existing', exact: true }).click();
  await expect(dialog.getByLabel('Student name')).toHaveValue('Els58 Existing');
  await dialog.getByLabel('Email address').fill(' ELS58.REAL.OTHER@EXAMPLE.TEST ');
  const duplicateUpdate = page.waitForResponse(r => r.request().method() === 'PUT');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click(); expect((await duplicateUpdate).status()).toBe(409);
  await expect(dialog.getByRole('alert')).toContainText('already registered'); expect(snapshot()).toBe(before);
  await dialog.getByLabel('Email address').fill('els58.real.duplicate@example.test');
  sql(`DELETE FROM student WHERE id=${existing}`); const absent = snapshot();
  await dialog.getByLabel('Student name').fill('Preserved Draft'); const missing = page.waitForResponse(r => r.request().method() === 'PUT');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click(); expect((await missing).status()).toBe(404);
  await expect(dialog.getByLabel('Student name')).toHaveValue('Preserved Draft'); expect(snapshot()).toBe(absent);
  const raw = await page.evaluate(async () => {
    const { apiMutate } = await import('/src/shared/api/client.ts'); const { student } = await import('/src/shared/api/contracts.ts'); const statuses: number[] = [];
    for (const body of [{name:'Valid'.padEnd(121),email:'els58.real.raw@example.test'},{name:'Valid',email:'x'.repeat(255)}]) {
      try { await apiMutate('POST','/api/students',body,student,{invalidate:[]}); } catch (e) { statuses.push((e as {detail:{status:number}}).detail.status); }
    } return statuses;
  }); expect(raw).toEqual([400,400]); expect(snapshot()).toBe(absent);
});

test('exact maximum raw lengths are stored and a missing detail is an explicit unavailable state', async ({ page }) => {
  await enter(page); await page.getByRole('button', { name: 'Register student', exact: true }).click(); const dialog = page.getByRole('dialog');
  const name = 'Els58 ' + 'N'.repeat(114), email = 'els58.real.' + 'a'.repeat(53) + '@' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(61);
  expect(name.length).toBe(120); expect(email.length).toBe(254);
  await dialog.getByLabel('Student name').fill(name); await dialog.getByLabel('Email address').fill(email);
  const pending = page.waitForResponse(r => r.request().method() === 'POST'); await dialog.getByRole('button', { name: 'Register student', exact: true }).click();
  const createdResponse = await pending; expect(createdResponse.status()).toBe(201); const created = await studentResponse(createdResponse);
  expect(stored(created.id)).toBe(`${created.id}|${name}|${email}`);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  // Clear the successful detail cache, then remove only this synthetic row before its explicit read.
  await page.evaluate(async () => (await import('/src/shared/api/cache.ts')).cache.invalidate(['student:']));
  sql(`DELETE FROM student WHERE id=${created.id}`);
  const missing = page.waitForResponse(r => r.url().endsWith(`/api/students/${created.id}`));
  await page.getByRole('button', { name, exact: true }).click(); expect((await missing).status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Borrower details unavailable' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Selected borrower' })).toHaveCount(0);
});

test('a real committed create with a lost response is verified before any second write', async ({ page }) => {
  await enter(page); let writes = 0;
  await page.route('**/api/students', async route => {
    writes++; const response = await route.fetch({ headers: { ...await route.request().allHeaders(), Origin: 'http://127.0.0.1:14132', 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors' } });
    expect(response.status()).toBe(201); await route.abort('failed');
  });
  await page.getByRole('button', { name: 'Register student', exact: true }).click(); const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Student name').fill(' Els58 Verified '); await dialog.getByLabel('Email address').fill(' ELS58.REAL.VERIFIED@EXAMPLE.TEST ');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Verify latest record' })).toBeVisible(); expect(writes).toBe(1);
  expect(sql("SELECT count(*) FROM student WHERE email='els58.real.verified@example.test'")).toBe('1');
  await dialog.getByRole('button', { name: 'Verify latest record' }).click(); await expect(dialog).toBeHidden();
  const selected = await page.evaluate(async () => (await import('/src/features/students/selection.ts')).borrowerSelection.snapshot());
  expect(selected?.name).toBe('Els58 Verified'); expect(selected?.email).toBe('els58.real.verified@example.test'); expect(writes).toBe(1);
  expect(stored(selected!.id)).toBe(`${selected!.id}|Els58 Verified|els58.real.verified@example.test`);
});

test('real backend responses cannot replace newer searches or refill signed-out private state', async ({ page }) => {
  seed('Els58 Older', 'els58.real.older@example.test'); seed('Els58 Newer', 'els58.real.newer@example.test'); seed('Els58 Held', 'els58.real.held@example.test');
  await enter(page); await expect(page.locator('.student-table tbody tr')).toHaveCount(3);
  let oldReady!: () => void, oldRelease!: () => void, lateReady!: () => void, lateRelease!: () => void;
  const oldStarted = new Promise<void>(yes => { oldReady = yes; }), oldHeld = new Promise<void>(yes => { oldRelease = yes; });
  const lateStarted = new Promise<void>(yes => { lateReady = yes; }), lateHeld = new Promise<void>(yes => { lateRelease = yes; });
  await page.route('**/api/students?*', async route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    if (q !== 'older' && q !== 'held') { await route.continue(); return; }
    const result = await route.fetch(); expect(result.status()).toBe(200);
    if (q === 'older') { oldReady(); await oldHeld; } else { lateReady(); await lateHeld; }
    try { await route.fulfill({ response: result }); } catch { /* A superseded browser fetch is intentionally canceled. */ }
  });
  const before = snapshot(), input = page.getByLabel('Find a borrower by name or email');
  await input.fill('older'); await oldStarted; await input.fill('newer'); await expect(page.getByRole('button', { name: 'Els58 Newer', exact: true })).toBeVisible();
  oldRelease(); await expect(page.getByRole('button', { name: 'Els58 Older', exact: true })).toHaveCount(0);
  await input.fill('held'); await lateStarted; await page.getByRole('button', { name: 'Sign out', exact: true }).click(); lateRelease();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await page.evaluate(async () => {
    const { cache } = await import('/src/shared/api/cache.ts'); const { borrowerSelection } = await import('/src/features/students/selection.ts');
    return { selection: borrowerSelection.snapshot(), cached: cache.get('students:directory:newer:0:20') };
  })).toEqual({ selection: null, cached: undefined });
  expect(snapshot()).toBe(before);
});

test('pending duplicate action rejected by the real backend clears access and writes nothing', async ({ page }) => {
  await enter(page); let writes = 0, started!: () => void, release!: () => void;
  const ready = new Promise<void>(yes => { started = yes; }), hold = new Promise<void>(yes => { release = yes; });
  await page.route('**/api/students', async route => { writes++; started(); await hold; await route.continue({ headers: { ...await route.request().allHeaders(), authorization: 'Basic aW52YWxpZDppbnZhbGlk' } }); });
  const before = snapshot(); await page.getByRole('button', { name: 'Register student', exact: true }).click(); const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Student name').fill('Els58 Rejected'); await dialog.getByLabel('Email address').fill('els58.real.rejected@example.test');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).dblclick(); await ready;
  await expect(dialog.getByRole('button', { name: 'Working…', exact: true })).toBeDisabled(); expect(writes).toBe(1);
  const rejected = page.waitForResponse(r => r.request().method() === 'POST'); release(); expect((await rejected).status()).toBe(401);
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible(); expect(writes).toBe(1); expect(snapshot()).toBe(before);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('keyboard and 360/768/1440 layouts use actual synthetic server data', async ({ page, browserName }) => {
  seed('Els58 Accessible Borrower', 'els58.real.accessible@example.test');
  seed('Els58 ' + 'N'.repeat(90), 'els58.real.layout.' + 'a'.repeat(46) + '@' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(61));
  seed('Els58 Second Borrower', 'els58.real.second@example.test'); await enter(page);
  const output = resolve('..','target','els58-layouts'); mkdirSync(output, { recursive: true });
  writeFileSync(resolve(output,`metadata-${browserName}.json`), JSON.stringify({
    sourceCommit: execFileSync('git',['-c',`safe.directory=${resolve('..')}`,'rev-parse','HEAD'],{cwd:resolve('..'),encoding:'utf8'}).trim(),
    browser: browserName, version: page.context().browser()!.version(), postgresql: sql("SELECT current_setting('server_version')"),
    database: sql('SELECT current_database()'), user: sql('SELECT current_user'), syntheticRows: sql('SELECT count(*) FROM student')
  }, null, 2));
  for (const width of [360,768,1440]) {
    await page.setViewportSize({ width, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByRole('button', { name: 'Select borrower Els58 Accessible Borrower' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByLabel('Find a borrower by name or email').focus(); await page.keyboard.type('Els58');
    await expect(page.locator('.student-table tbody tr')).toHaveCount(3);
    await page.screenshot({ path: resolve(output,`students-real-${browserName}-${width}.png`), fullPage: true });
    await page.getByLabel('Find a borrower by name or email').fill('');
  }
  await page.setViewportSize({ width: 360, height: 900 });
  await page.getByRole('button', { name: `Select borrower Els58 ${'N'.repeat(90)}`, exact: true }).click();
  await expect(page.getByRole('region', { name: 'Selected borrower' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: resolve(output, `students-selected-real-${browserName}-360.png`), fullPage: true });
  const opener = page.getByRole('button', { name: 'Register student', exact: true }); await opener.focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog'); await expect(dialog.getByRole('heading')).toBeFocused(); await page.keyboard.press('Tab');
  await expect(dialog.getByLabel('Student name')).toBeFocused(); await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape'); await expect(opener).toBeFocused();
});
