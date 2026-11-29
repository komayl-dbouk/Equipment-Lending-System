import { test, expect, type Page } from '@playwright/test';

const alpha = '{"id":9007199254740993,"name":"Alpha Student","email":"alpha@example.test"}';
const beta = '{"id":9223372036854775807,"name":"Beta Student","email":"beta@example.test"}';
function pageBody(items = alpha, total = '1', pages = '1', page = 0) {
  return `{"items":[${items}],"page":${page},"size":20,"totalElements":${total},"totalPages":${pages}}`;
}
async function signIn(page: Page) {
  await page.route('**/api/equipment', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.route('**/api/loans', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.route('**/api/loans/overdue', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.goto('/signin'); await page.getByLabel('Staff username').fill('synthetic-staff');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Students', exact: true }).click();
}

test('bounded queries, latest-query ordering, exact large totals and sign-out during a read', async ({ page }) => {
  let oldStarted!: () => void, releaseOld!: () => void, lateStarted!: () => void, releaseLate!: () => void;
  const started = new Promise<void>(yes => { oldStarted = yes; });
  const held = new Promise<void>(yes => { releaseOld = yes; });
  const lateReady = new Promise<void>(yes => { lateStarted = yes; });
  const lateHeld = new Promise<void>(yes => { releaseLate = yes; });
  const queries: string[] = [];
  await page.route('**/api/students?*', async route => {
    const params = new URL(route.request().url()).searchParams, q = params.get('q') ?? ''; queries.push(q);
    expect(params.get('size')).toBe('20');
    if (q === 'older') { oldStarted(); await held; try { await route.fulfill({ contentType: 'application/json', body: pageBody(alpha) }); } catch {} return; }
    if (q === 'late') { lateStarted(); await lateHeld; try { await route.fulfill({ contentType: 'application/json', body: pageBody(beta) }); } catch {} return; }
    await route.fulfill({ contentType: 'application/json', body: q === 'newer' ? pageBody(beta, '9223372036854775807', '461168601842738791') : pageBody() });
  });
  await signIn(page); await expect(page.getByRole('button', { name: 'Alpha Student', exact: true })).toBeVisible();
  const search = page.getByLabel('Find a borrower by name or email'); await search.fill('a');
  await expect(page.getByRole('heading', { name: 'Refine your search' })).toBeVisible();
  expect(queries).not.toContain('a'); await search.fill('older'); await started; await search.fill('newer');
  await expect(page.getByRole('button', { name: 'Beta Student', exact: true })).toBeVisible();
  const totals = page.locator('.students-total');
  expect((await totals.textContent())?.split(' matching students')[0].replace(/\D/g, '')).toBe('9223372036854775807');
  releaseOld(); await expect(page.getByRole('button', { name: 'Alpha Student', exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  await search.fill('late'); await lateReady; await page.getByRole('button', { name: 'Sign out', exact: true }).click(); releaseLate();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.getByText('beta@example.test', { exact: true })).toHaveCount(0);
});

test('keyboard form recovery, summary links, duplicate-submit prevention and rejected pending access', async ({ page }) => {
  let release!: () => void, writes = 0;
  const held = new Promise<void>(yes => { release = yes; });
  await page.route('**/api/students?*', route => route.fulfill({ contentType: 'application/json', body: pageBody() }));
  await page.route('**/api/students', async route => {
    writes++; await held;
    await route.fulfill({ status: 409, contentType: 'application/json', body: '{"code":"DUPLICATE_EMAIL","fieldErrors":{}}' });
  });
  await signIn(page);
  const opener = page.getByRole('button', { name: 'Register student', exact: true }); await opener.focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Register student' });
  await expect(dialog.getByRole('heading')).toBeFocused(); await page.keyboard.press('Tab'); await expect(dialog.getByLabel('Student name')).toBeFocused();
  await dialog.getByLabel('Student name').fill(' Draft Student '); await dialog.getByLabel('Email address').fill(' DUP@EXAMPLE.TEST ');
  const submit = dialog.getByRole('button', { name: 'Register student', exact: true }); await submit.dblclick();
  await expect(dialog.getByRole('button', { name: 'Working…', exact: true })).toBeDisabled(); expect(writes).toBe(1); release();
  await expect(dialog.getByRole('alert')).toContainText('already registered');
  await expect(dialog.getByRole('alert').locator('..')).toBeFocused();
  await dialog.getByRole('link', { name: /already registered/ }).click(); await expect(dialog.getByLabel('Email address')).toBeFocused();
  await expect(dialog.getByLabel('Email address')).toHaveValue(' DUP@EXAMPLE.TEST ');
  await page.keyboard.press('Escape'); await expect(dialog).toBeHidden(); await expect(opener).toBeFocused();
  await page.getByRole('button', { name: 'Review current draft' }).click();
  await page.unroute('**/api/students');
  await page.route('**/api/students', async route => { writes++; await route.fulfill({ status: 401, body: 'broken access body' }); });
  await dialog.getByRole('button', { name: 'Register student', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible(); expect(writes).toBe(2);
  await expect(page.getByLabel('Student name')).toHaveCount(0);
});

test('explicit detail failures do not turn known directory rows into invented labels', async ({ page }) => {
  await page.route('**/api/students?*', route => route.fulfill({ contentType: 'application/json', body: pageBody() }));
  await page.route('**/api/students/9007199254740993', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"code":"STUDENT_NOT_FOUND"}' }));
  await signIn(page); await page.getByRole('button', { name: 'Alpha Student', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Borrower details unavailable' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Alpha Student', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Selected borrower' })).toHaveCount(0);
});

for (const width of [360, 768, 1440]) test(`student controls reflow and honor reduced motion at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/students?*', route => route.fulfill({ contentType: 'application/json', body: pageBody(`${alpha},${beta}`, '2') }));
  await signIn(page); await expect(page.getByRole('button', { name: 'Select borrower Beta Student' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const button of await page.locator('.students-workspace button:visible').all()) {
    const bounds = await button.boundingBox(); expect(bounds?.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByLabel('Find a borrower by name or email').focus();
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).not.toBe('none');
});
