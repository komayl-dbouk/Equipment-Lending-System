import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const container = process.env.ELS_REAL_DB_CONTAINER!, dbUser = process.env.ELS_REAL_DB_USER!;
function sql(query: string) { return execFileSync('docker', ['exec', container, 'psql', '-U', dbUser, '-d', 'els_pr32_browser', '-At', '-c', query], { encoding: 'utf8' }).trim(); }
function clean() { sql("DELETE FROM loan WHERE student_id IN (SELECT id FROM student WHERE email='els60.overview@example.test'); DELETE FROM equipment WHERE inventory_code LIKE 'ELS60-OV-%'; DELETE FROM student WHERE email='els60.overview@example.test';"); }
function seed() {
  const day = "(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Beirut')::date";
  sql(`INSERT INTO student(id,name,email) VALUES (9223372036854775807,'ELS60 Synthetic Borrower','els60.overview@example.test');
    INSERT INTO equipment(id,inventory_code,name,category) VALUES (9007199254740993,'ELS60-OV-CAMERA','Studio camera','Media'),(9007199254740994,'ELS60-OV-RECORDER','Field recorder','Audio'),(9007199254740995,'ELS60-OV-LAPTOP','Workshop laptop','Computing'),(9007199254740996,'ELS60-OV-PROJECTOR','Projector','Media');
    INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date,return_date) VALUES
    (9223372036854775807,9007199254740993,${day}-5,${day}-1,NULL),
    (9223372036854775807,9007199254740994,${day}-4,${day},NULL),
    (9223372036854775807,9007199254740995,${day}-6,${day}-2,${day}-1);`);
}
function oracle() { return sql("SELECT (SELECT count(*) FROM equipment e WHERE NOT EXISTS (SELECT 1 FROM loan l WHERE l.equipment_id=e.id AND l.return_date IS NULL)) || '|' || (SELECT count(*) FROM loan WHERE return_date IS NULL) || '|' || (SELECT count(*) FROM loan WHERE return_date IS NULL AND due_date < (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Beirut')::date)").split('|'); }
async function counts(page: Page) {
  const expected = oracle();
  for (const [i,name] of ['Available now','Out on loan','Needs a follow-up'].entries()) await expect(page.getByRole('region', { name, exact: true }).locator('.ov-value')).toHaveText(expected[i]);
}
async function signIn(page: Page) {
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill(process.env.ELS_REAL_STAFF_USER!);
  await page.getByLabel('Password', { exact: true }).fill(process.env.ELS_REAL_STAFF_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Keep good things moving.', exact: true })).toBeVisible();
}
test.beforeEach(() => { clean(); seed(); }); test.afterEach(clean);
test('overview matches independent SQL before/after return and borrowing, including due today', async ({ page }, info) => {
  test.setTimeout(60_000);
  const lookups: string[] = [];
  page.on('request', request => { if (request.url().includes('/api/students/lookup')) lookups.push(new URL(request.url()).searchParams.get('ids') ?? ''); });
  await signIn(page); await counts(page);
  const followUp = page.getByRole('region', { name: 'Overdue follow-up', exact: true });
  await expect(followUp.getByRole('heading', { name: 'Studio camera', exact: true })).toBeVisible();
  await expect(followUp.getByRole('heading', { name: 'Field recorder', exact: true })).toHaveCount(0);
  await expect(followUp.getByRole('heading', { name: 'Workshop laptop', exact: true })).toHaveCount(0);
  await expect(page.getByText('ELS60 Synthetic Borrower', { exact: true })).toHaveCount(4);
  expect(lookups.length).toBeGreaterThan(0); expect(lookups.every(ids => ids === '9223372036854775807')).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const output = path.resolve('../reports/sprint-5'); fs.mkdirSync(output, { recursive: true });
  for (const width of [360,768,1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
    expect(await page.locator('.ov-page').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    await page.screenshot({ path: path.join(output, `els-60-${info.project.name}-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 360, height: 900 });
  await page.getByRole('heading', { name: 'Keep good things moving.', exact: true }).focus();
  for (let index = 0; index < 24; index++) {
    await page.keyboard.press('Tab');
    const visible = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement;
      if (!active?.closest('.ov-page')) return true;
      const rect = active.getBoundingClientRect();
      const bar = document.querySelector('.bottom-nav')!.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= bar.top;
    });
    expect(visible).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const returnId = sql('SELECT id FROM loan WHERE equipment_id=9007199254740993');
  const today = sql("SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Beirut')::date::text");
  await page.evaluate(async ({ returnId, today }) => {
    const { apiMutate } = await import('/src/shared/api/client.ts'); const { loan } = await import('/src/shared/api/contracts.ts');
    await apiMutate('POST', `/api/loans/${returnId}/return`, { returnDate: today }, loan, { invalidate: ['overview:'] });
  }, { returnId, today });
  await counts(page); await expect(page.getByText('No overdue loans', { exact: true })).toBeVisible();
  const borrowingDate = sql("SELECT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Beirut')::date-10)::text");
  const dueDate = sql("SELECT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Beirut')::date+1)::text");
  await page.evaluate(async ({ borrowingDate, dueDate }) => {
    const { apiMutate } = await import('/src/shared/api/client.ts'); const { loan } = await import('/src/shared/api/contracts.ts'); const { id, idToken } = await import('/src/shared/api/ids.ts');
    await apiMutate('POST', '/api/loans', { studentId: idToken(id('9223372036854775807')), equipmentId: idToken(id('9007199254740996')), borrowingDate, dueDate }, loan, { invalidate: ['overview:'] });
  }, { borrowingDate, dueDate });
  await counts(page);
  await expect(page.getByRole('region', { name: 'Recent loans', exact: true }).getByRole('heading', { level: 3 }).first()).toHaveText('Projector');
  expect(sql('SELECT count(*) FROM loan WHERE equipment_id=9007199254740996 AND return_date IS NULL')).toBe('1');
  await page.getByRole('link', { name: 'Browse available equipment', exact: true }).click();
  await expect(page).toHaveURL(/\/equipment\?available=true$/); await page.goBack(); await counts(page);
  const borrow = page.getByRole('link', { name: 'Borrow equipment', exact: true }); await borrow.focus(); await expect(borrow).toBeFocused(); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/loans\?action=borrow$/);
});
test('a partial HTTP failure stays unavailable and a later 401 clears the visible overview', async ({ page }) => {
  await page.route('**/api/loans/overdue', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"code":"INTERNAL_ERROR","message":"private SQL must not display"}' }));
  await signIn(page);
  const failed = page.getByRole('region', { name: 'Needs a follow-up', exact: true });
  await expect(failed.getByText('Unavailable', { exact: true })).toBeVisible();
  await expect(failed.locator('.ov-value')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Available now', exact: true }).locator('.ov-value')).toHaveText(oracle()[0]);
  await expect(page.getByText('private SQL must not display')).toHaveCount(0);
  const before = oracle();
  await page.route('**/api/loans', route => route.fulfill({ status: 401, contentType: 'text/html', body: 'not JSON' }));
  await page.getByRole('button', { name: 'Refresh overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.getByText('ELS60 Synthetic Borrower')).toHaveCount(0);
  expect(oracle()).toEqual(before);
});
