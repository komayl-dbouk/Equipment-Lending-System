import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { waitForWorkspace } from './workspace-readiness';

const base = process.env.ELS_PACKAGED_BASE_URL!, username = process.env.ELS_PACKAGED_STAFF_USER!, password = process.env.ELS_PACKAGED_STAFF_PASSWORD!;
const db = process.env.ELS_PACKAGED_DB_CONTAINER!, dbUser = process.env.ELS_PACKAGED_DB_USER!, dbName = process.env.ELS_PACKAGED_DB_NAME!;
if (!db || !dbUser || !dbName) throw new Error('Packaged lending tests require the owned database identity.');
function sql(query: string) { return execFileSync('docker', ['exec', db, 'psql', '-v', 'ON_ERROR_STOP=1', '-U', dbUser, '-d', dbName, '-At', '-c', query], { encoding: 'utf8' }).trim(); }
function day(offset = 0) { return sql(`SELECT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Beirut')::date+${offset})::text`); }
function clean() { sql("DELETE FROM loan WHERE equipment_id IN (SELECT id FROM equipment WHERE inventory_code LIKE 'ELS67-%'); DELETE FROM equipment WHERE inventory_code LIKE 'ELS67-%'; DELETE FROM student WHERE email LIKE 'els67.%';"); }
function seed() { sql("INSERT INTO student(name,email) VALUES ('Els67 Borrower','els67.borrower@example.test'); INSERT INTO equipment(inventory_code,name,category) VALUES ('ELS67-CAMERA','Els67 Camera','Media');"); }
async function enter(page: Page) {
  await page.goto('/signin'); await page.getByLabel('Staff username').fill(username); await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Keep good things moving.', exact: true })).toBeVisible();
}
async function openLoans(page: Page) { await page.getByRole('link', { name: 'Loans', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Every handover, taken care of.' })).toBeVisible(); }
async function borrowingReview(page: Page, borrower = 'Els67 Borrower', item = 'Els67 Camera') {
  await page.getByRole('button', { name: 'Borrow equipment', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Borrow equipment', exact: true });
  await dialog.getByLabel('Search borrowers by name or email').fill(borrower);
  await dialog.getByRole('button', { name: new RegExp(borrower) }).click();
  const option = dialog.locator('#borrow-equipment option').filter({ hasText: item });
  await expect(option).toHaveCount(1);
  await dialog.locator('#borrow-equipment').selectOption((await option.getAttribute('value'))!);
  await dialog.getByLabel('Borrowing date', { exact: true }).fill(day(1)); await dialog.getByLabel('Due date', { exact: true }).fill(day(2));
  await dialog.getByRole('button', { name: 'Review borrowing', exact: true }).click();
  await expect(dialog.getByRole('region', { name: 'Borrowing review' })).toBeVisible(); return dialog;
}
const rows = (page: Page) => page.getByRole('list', { name: 'Lending history' }).locator('li');
test.beforeEach(clean); test.afterEach(clean);

test('staff register/edit a borrower, manage an item, borrow, return and reborrow through the packaged UI', async ({ page }) => {
  test.setTimeout(90_000); await enter(page);
  await page.getByRole('link', { name: 'Students', exact: true }).click(); await page.getByRole('button', { name: 'Register student', exact: true }).click();
  let dialog = page.getByRole('dialog', { name: 'Register student', exact: true });
  await dialog.getByLabel('Student name').fill('Els67 Journey'); await dialog.getByLabel('Email address').fill(' ELS67.JOURNEY@EXAMPLE.TEST ');
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Selected borrower' })).toContainText('Els67 Journey');
  await page.getByRole('button', { name: 'Edit Els67 Journey', exact: true }).click(); dialog = page.getByRole('dialog', { name: 'Edit student' });
  await dialog.getByLabel('Student name').fill('Els67 Journey Updated'); await dialog.getByRole('button', { name: 'Save changes' }).click(); await expect(dialog).not.toBeVisible();
  expect(sql("SELECT name || '|' || email FROM student WHERE email='els67.journey@example.test'")).toBe('Els67 Journey Updated|els67.journey@example.test');
  await page.getByRole('link', { name: 'Equipment', exact: true }).click(); await page.getByRole('button', { name: 'Add equipment', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Add equipment', exact: true });
  await dialog.getByLabel('Inventory code').fill(' els67-journey '); await dialog.getByLabel('Name', { exact: true }).fill('Els67 Journey Camera'); await dialog.getByLabel('Category').fill('Media');
  await dialog.getByRole('button', { name: 'Add item', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Els67 Journey Camera', exact: true })).toBeVisible();
  await openLoans(page); dialog = await borrowingReview(page, 'Els67 Journey Updated', 'Els67 Journey Camera');
  await dialog.getByRole('button', { name: 'Confirm borrowing' }).click(); await expect(rows(page).filter({ hasText: 'Els67 Journey Camera' })).toHaveCount(1);
  expect(sql("SELECT count(*) FROM loan l JOIN equipment e ON e.id=l.equipment_id WHERE e.inventory_code='ELS67-JOURNEY' AND l.return_date IS NULL")).toBe('1');
  await page.getByRole('link', { name: 'Overview', exact: true }).click(); await expect(page.getByRole('region', { name: 'Available now' }).locator('.ov-value')).toHaveText('0');
  await page.getByRole('link', { name: 'View active loans', exact: true }).click(); await page.getByRole('button', { name: 'Return Els67 Journey Camera' }).click();
  dialog = page.getByRole('dialog', { name: 'Record equipment return' }); await dialog.getByLabel('Return date', { exact: true }).fill(day(1));
  await dialog.getByRole('button', { name: 'Confirm return' }).click();
  await expect(page.getByText('No lending records match', { exact: true })).toBeVisible();
  expect(sql("SELECT return_date::text FROM loan l JOIN equipment e ON e.id=l.equipment_id WHERE e.inventory_code='ELS67-JOURNEY'")).toBe(day(1));
  dialog = await borrowingReview(page, 'Els67 Journey Updated', 'Els67 Journey Camera'); await dialog.getByRole('button', { name: 'Confirm borrowing' }).click();
  await expect(rows(page)).toHaveCount(1);
  expect(sql("SELECT count(*) || '|' || count(*) FILTER (WHERE return_date IS NULL) FROM loan l JOIN equipment e ON e.id=l.equipment_id WHERE e.inventory_code='ELS67-JOURNEY'")).toBe('2|1');
  await page.getByRole('button', { name: 'Returned', exact: true }).click(); await expect(rows(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Sign out' }).click(); await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('two staff clients cannot borrow the same item or overwrite a completed return', async ({ page, browser }) => {
  test.setTimeout(100_000); seed(); const other = await browser.newContext(); const second = await other.newPage();
  try {
    await enter(page); await enter(second); await openLoans(page); await openLoans(second);
    const firstDialog = await borrowingReview(page), secondDialog = await borrowingReview(second);
    await firstDialog.getByRole('button', { name: 'Confirm borrowing' }).click(); await expect(rows(page)).toHaveCount(1);
    await secondDialog.getByRole('button', { name: 'Confirm borrowing' }).click(); await expect(secondDialog.getByText('This equipment is already on loan.')).toBeVisible();
    await expect(secondDialog.getByLabel('Due date', { exact: true })).toHaveValue(day(2));
    expect(sql("SELECT count(*) FROM loan l JOIN equipment e ON e.id=l.equipment_id WHERE e.inventory_code='ELS67-CAMERA' AND l.return_date IS NULL")).toBe('1');
    await secondDialog.getByRole('button', { name: 'Close', exact: true }).click(); await second.getByRole('button', { name: 'Discard borrowing draft' }).click(); await second.getByRole('button', { name: 'Refresh history' }).click();
    await page.getByRole('button', { name: 'Return Els67 Camera' }).click(); await second.getByRole('button', { name: 'Return Els67 Camera' }).click();
    const one = page.getByRole('dialog', { name: 'Record equipment return' }), two = second.getByRole('dialog', { name: 'Record equipment return' });
    await one.getByLabel('Return date', { exact: true }).fill(day(1)); await two.getByLabel('Return date', { exact: true }).fill(day(2));
    await one.getByRole('button', { name: 'Confirm return' }).click(); await expect(one).not.toBeVisible();
    await two.getByRole('button', { name: 'Confirm return' }).click(); await two.getByRole('button', { name: 'Verify committed return' }).click();
    await expect(two).not.toBeVisible(); expect(sql("SELECT return_date::text FROM loan l JOIN equipment e ON e.id=l.equipment_id WHERE e.inventory_code='ELS67-CAMERA'")).toBe(day(1));
  } finally { await other.close(); }
});

for (const fault of ['lost response', 'malformed success'] as const) {
  test(`a ${fault} after commit retains its draft and is read-verified without replay`, async ({ page }) => {
    test.setTimeout(90_000);
    seed();
    await enter(page);
    await openLoans(page);
    let attempts = 0;
    await page.route('**/api/loans', async route => {
      if (route.request().method() !== 'POST') return route.continue();
      attempts++;
      const response = await route.fetch({ headers: { ...await route.request().allHeaders(), Origin: base, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors' } });
      expect(response.status()).toBe(201);
      if (fault === 'lost response') await route.abort('failed');
      else await route.fulfill({ status: 201, contentType: 'application/json', body: '{"unexpected":true}' });
    });
    const dialog = await borrowingReview(page);
    await dialog.getByRole('button', { name: 'Confirm borrowing' }).dblclick();
    await expect(dialog.getByRole('button', { name: 'Verify committed history' })).toBeVisible();
    expect(attempts).toBe(1);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Discard borrowing draft' })).toBeDisabled();
    await page.getByRole('button', { name: 'Review borrowing draft' }).click();
    await dialog.getByRole('button', { name: 'Verify committed history' }).click();
    await expect(dialog).not.toBeVisible();
    expect(attempts).toBe(1);
    expect(sql("SELECT count(*) FROM loan l JOIN equipment e ON e.id=l.equipment_id WHERE e.inventory_code='ELS67-CAMERA'")).toBe('1');

    if (fault === 'malformed success') return;
    await page.unroute('**/api/loans');
    const before = sql('SELECT count(*) FROM loan');
    await page.route('**/api/loans', route => route.fulfill({ status: 401, contentType: 'text/html', body: 'broken unauthorized body' }));
    await page.getByRole('button', { name: 'Refresh history' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
    expect(sql('SELECT count(*) FROM loan')).toBe(before);
    await expect(page.getByText('Els67 Borrower', { exact: true })).toHaveCount(0);
  });
}

test('overdue boundary, exact references and unknown AND-filter history remain authoritative', async ({ page }, info) => {
  sql(`INSERT INTO student(id,name,email) VALUES (9223372036854775807,'Els67 Precision','els67.precision@example.test');
    INSERT INTO equipment(id,inventory_code,name,category) VALUES (9007199254740993,'ELS67-OVERDUE','Els67 Overdue','Media'),(9007199254740994,'ELS67-TODAY','Els67 Due Today','Media'),(9007199254740995,'ELS67-RETURNED','Els67 Returned','Media');
    INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date,return_date) VALUES
    (9223372036854775807,9007199254740993,'${day(-5)}','${day(-1)}',NULL),
    (9223372036854775807,9007199254740994,'${day(-5)}','${day()}',NULL),
    (9223372036854775807,9007199254740995,'${day(-5)}','${day(-1)}','${day()}');`);
  const exactLookup = (url: string) => new URL(url).pathname === '/api/students/lookup' &&
    new URL(url).searchParams.get('ids') === '9223372036854775807';
  const lookup: string[] = [];
  page.on('requestfailed', request => { if (exactLookup(request.url())) lookup.push(`request failed: ${request.failure()?.errorText}`); });
  page.on('response', response => { if (exactLookup(response.url())) lookup.push(`HTTP ${response.status()}`); });
  await enter(page); await openLoans(page); await page.getByRole('button', { name: 'Overdue', exact: true }).click();
  await expect(rows(page)).toHaveCount(1); await expect(rows(page).getByRole('heading', { name: 'Els67 Overdue' })).toBeVisible();
  try {
    await expect(rows(page).getByText('Els67 Precision', { exact: true })).toBeVisible();
    expect(lookup).toContain('HTTP 200');
  } finally {
    await info.attach('exact-borrower-lookup-outcomes', { body: lookup.join('\n'), contentType: 'text/plain' });
  }
  const combined = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/loans' && url.searchParams.get('studentId') === '9223372036854775807' &&
      url.searchParams.get('equipmentId') === '9007199254740993';
  });
  await rows(page).getByRole('button', { name: 'Matching history' }).click();
  await expect(page).toHaveURL(/studentId=9223372036854775807&equipmentId=9007199254740993/);
  const filtered = await combined;
  expect(filtered.status()).toBe(200);
  const body = await filtered.text();
  expect(body).toContain('"studentId":9223372036854775807');
  expect(body).toContain('"equipmentId":9007199254740993');
  expect(body).not.toContain('"equipmentId":9007199254740994');
  await expect(page.getByRole('status').filter({ hasText: '1 matching records · 1 records in this server response' })).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).filter({ has: page.getByRole('heading', { name: 'Els67 Overdue', exact: true }) })
    .getByRole('link', { name: 'Open equipment' }).click();
  await waitForWorkspace(page, 'Equipment');
  await expect(page.getByRole('heading', { name: 'Els67 Overdue', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Els67 Due Today', exact: true })).toHaveCount(0);
  await openLoans(page);
  await page.evaluate(() => { history.pushState({}, '', '/loans?state=all&studentId=9223372036854775806&equipmentId=9007199254740993'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.getByRole('heading', { name: 'No lending records match', exact: true })).toBeVisible();
  expect(sql("SELECT count(*) FROM loan WHERE student_id=9223372036854775807")).toBe('3');
});

test('workspace readiness rejects the old overview until equipment navigation commits', async ({ page }) => {
  seed(); sql(`INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date) SELECT s.id,e.id,'${day(-1)}','${day(1)}' FROM student s,equipment e WHERE s.email='els67.borrower@example.test' AND e.inventory_code='ELS67-CAMERA';`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await enter(page);
  await expect(page.getByRole('region', { name: 'Recent loans', exact: true })).toContainText('Els67 Camera');
  await page.evaluate(() => {
    const link = document.querySelector<HTMLAnchorElement>('.sidebar-nav a[href="/equipment"]')!;
    const hold = (event: MouseEvent) => { event.preventDefault(); event.stopImmediatePropagation(); };
    link.addEventListener('click', hold, true);
    (window as unknown as { releaseEquipmentNavigation: () => void }).releaseEquipmentNavigation = () => {
      link.removeEventListener('click', hold, true); link.click();
    };
  });
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  try {
    await expect(page.getByRole('heading', { level: 1, name: 'Keep good things moving.', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Els67 Camera', exact: true })).toBeVisible();
    await expect(waitForWorkspace(page, 'Equipment', 250)).rejects.toThrow();
  } finally { await page.evaluate(() => (window as unknown as { releaseEquipmentNavigation: () => void }).releaseEquipmentNavigation()); }
  await waitForWorkspace(page, 'Equipment');
  await page.addScriptTag({ path: resolve('..', 'target', 'audit', 'node_modules', 'axe-core', 'axe.min.js') });
  const contrast = () => page.evaluate(async () => {
    const result = await (window as unknown as { axe: { run: (root: Document, options: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } });
    return result.violations.map(value => ({ id: value.id, targets: value.nodes.map(node => node.target) }));
  });
  const fault = await page.addStyleTag({ content: '.sidebar .nav-link { color:#ffffff!important; background:#eeeeee!important; }' });
  try { expect((await contrast()).some(value => value.id === 'color-contrast' && value.targets.some(target => target.some(selector => selector.includes('.sidebar-nav'))))).toBe(true); }
  finally { await fault.evaluate(element => element.remove()); }
  expect(await contrast()).toEqual([]);
});

test('packaged screens pass scoped axe, keyboard, responsive and reduced-motion checks', async ({ page }, info) => {
  test.setTimeout(180_000); seed(); sql(`INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date) SELECT s.id,e.id,'${day(-1)}','${day(1)}' FROM student s,equipment e WHERE s.email='els67.borrower@example.test' AND e.inventory_code='ELS67-CAMERA';`); await enter(page);
  const output = resolve('..', 'target', 'els67-browser'); mkdirSync(output, { recursive: true });
  const results: unknown[] = [];
  for (const width of [360, 768, 1440]) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('.nav-link:visible').first()).toHaveCSS('transition-property', 'none');
    await page.setViewportSize({ width, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const name of ['Overview', 'Equipment', 'Students', 'Loans']) {
      await page.getByRole('link', { name, exact: true }).click();
      await waitForWorkspace(page, name);
      if (name === 'Overview') await expect(page.getByRole('region', { name: 'Recent loans', exact: true })).toContainText('Els67 Borrower');
      if (name === 'Students') await expect(page.getByRole('button', { name: 'Els67 Borrower', exact: true })).toBeVisible();
      if (name === 'Equipment') await expect(page.getByRole('heading', { name: 'Els67 Camera', exact: true })).toBeVisible();
      if (name === 'Loans') await expect(rows(page)).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.addScriptTag({ path: resolve('..', 'target', 'audit', 'node_modules', 'axe-core', 'axe.min.js') });
      const audit = await page.evaluate(async () => {
        const routeBefore = location.pathname, headingBefore = document.querySelector('main h1')?.textContent;
        const result = await (window as unknown as { axe: { run: (root: Document, options: unknown) => Promise<{ violations: { id: string; impact: string; nodes: { target: string[]; failureSummary?: string; any: { id: string; data: unknown }[] }[] }[]; passes: unknown[] }> } }).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
        return { routeBefore, routeAfter: location.pathname, headingBefore, headingAfter: document.querySelector('main h1')?.textContent, violations: result.violations.map(value => ({ id: value.id, impact: value.impact, nodes: value.nodes.map(node => ({ target: node.target, failureSummary: node.failureSummary, checks: node.any.map(check => ({ id: check.id, data: check.data })) })) })), passedRules: result.passes.length };
      });
      expect(audit.routeAfter).toBe(audit.routeBefore); expect(audit.headingAfter).toBe(audit.headingBefore);
      results.push({ screen: name, width, ...audit }); expect(audit.violations, `${name} at ${width}px`).toEqual([]);
      await page.screenshot({ path: resolve(output, `${name.toLowerCase()}-${width}-${info.project.name}.png`), fullPage: true });
      if (name === 'Loans') expect(await page.locator('.loan-desk').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    }
  }
  await page.getByRole('button', { name: 'Borrow equipment', exact: true }).focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Borrow equipment', exact: true }); await expect(dialog.getByRole('heading')).toBeFocused();
  await page.keyboard.press('Tab'); await expect(dialog.getByLabel('Search borrowers by name or email')).toBeFocused();
  await page.keyboard.press('Escape'); await expect(dialog).not.toBeVisible(); await expect(page.getByRole('button', { name: 'Borrow equipment', exact: true })).toBeFocused();
  writeFileSync(resolve(output, `accessibility-${info.project.name}.json`), JSON.stringify({ browser: page.context().browser()!.version(), results }, null, 2));
});
