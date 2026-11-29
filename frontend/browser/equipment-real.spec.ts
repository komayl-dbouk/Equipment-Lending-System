import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const username = process.env.ELS_REAL_STAFF_USER!;
const password = process.env.ELS_REAL_STAFF_PASSWORD!;
const container = process.env.ELS_REAL_DB_CONTAINER!;
const dbUser = process.env.ELS_REAL_DB_USER!;
const PREFIX = 'ELS57REAL';
function sql(query: string): string {
  return execFileSync('docker', ['exec', container, 'psql', '-U', dbUser, '-d', 'els_pr32_browser', '-At', '-c', query], { encoding: 'utf8' }).trim();
}
function clean() {
  sql("DELETE FROM loan WHERE equipment_id IN (SELECT id FROM equipment WHERE inventory_code LIKE 'ELS57REAL%'); DELETE FROM equipment WHERE inventory_code LIKE 'ELS57REAL%'; DELETE FROM student WHERE email='els57.real@example.test';");
}
async function signIn(page: Page) {
  await page.goto('/signin');
  await page.getByLabel('Staff username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Equipment', exact: true })).toBeVisible();
}
const card = (page: Page, name: string) => page.locator('.equipment-item').filter({ has: page.getByRole('heading', { name, exact: true }) });
test.beforeEach(clean);
test.afterEach(clean);

test('real create, local search/filter, edit and unreferenced deletion match SQL', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'No equipment yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Add equipment' }).click();
  await page.getByRole('dialog').getByLabel('Inventory code').fill('x'.repeat(51));
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Camera Alpha');
  await page.getByRole('dialog').getByLabel('Category').fill('Media');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('dialog').getByLabel('Inventory code')).toBeFocused();
  await expect(page.getByRole('dialog').getByText('Use at most 50 characters before trimming.', { exact: true })).toBeVisible();
  expect(sql("SELECT count(*) FROM equipment WHERE inventory_code LIKE 'ELS57REAL%'")).toBe('0');
  await page.getByRole('dialog').getByLabel('Inventory code').fill(` ${PREFIX}-camera `);
  await page.getByLabel('Name', { exact: true }).fill('  Camera Alpha  ');
  await page.getByRole('dialog').getByLabel('Category').fill('  Media  ');
  await page.getByLabel('Description').fill('');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'added in the refreshed inventory' })).toBeVisible();
  const stored = sql("SELECT id::text || '|' || inventory_code || '|' || name || '|' || category || '|' || COALESCE(description,'<null>') FROM equipment WHERE inventory_code='ELS57REAL-CAMERA'");
  expect(stored).toMatch(/^\d+\|ELS57REAL-CAMERA\|Camera Alpha\|Media\|<null>$/);
  const id = stored.split('|')[0];
  await page.getByLabel('Search loaded equipment').fill('camera alpha');
  await expect(card(page, 'Camera Alpha')).toBeVisible();
  await page.getByRole('combobox', { name: 'Category' }).selectOption('Media');
  await page.getByRole('combobox', { name: 'Availability' }).selectOption('on-loan');
  await expect(page.getByText('No matching equipment')).toBeVisible();
  await page.getByRole('combobox', { name: 'Availability' }).selectOption('available');
  await card(page, 'Camera Alpha').getByRole('button', { name: 'Edit details' }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('  Camera Beta  ');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'updated in the refreshed inventory' })).toBeVisible();
  expect(sql(`SELECT id::text || '|' || name || '|' || COALESCE(description,'<null>') FROM equipment WHERE inventory_code='ELS57REAL-CAMERA'`)).toBe(`${id}|Camera Beta|<null>`);
  await page.getByLabel('Search loaded equipment').fill('camera beta');
  await card(page, 'Camera Beta').getByRole('button', { name: 'Delete item' }).click();
  await expect(page.getByRole('dialog', { name: 'Delete Camera Beta?' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'was deleted' })).toBeVisible();
  expect(sql("SELECT count(*) FROM equipment WHERE inventory_code='ELS57REAL-CAMERA'")).toBe('0');
});

test('local pagination never truncates the trusted 13-item snapshot', async ({ page }) => {
  sql("INSERT INTO equipment(inventory_code,name,category) SELECT 'ELS57REAL-PAGE-' || lpad(n::text,2,'0'),'Page Camera ' || lpad(n::text,2,'0'),'Media' FROM generate_series(1,13) n;");
  await signIn(page);
  await page.getByLabel('Search loaded equipment').fill('Page Camera');
  await expect(page.getByText('13 of 13 loaded items')).toBeVisible();
  await expect(page.locator('.equipment-item')).toHaveCount(12);
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('.equipment-item')).toHaveCount(1);
  await expect(card(page, 'Page Camera 13')).toBeVisible();
});

test('duplicate code preserves draft; active and returned history protect exact high ID', async ({ page }) => {
  sql("INSERT INTO student(id,name,email) VALUES (9007199254740995,'Synthetic Borrower','els57.real@example.test'); INSERT INTO equipment(id,inventory_code,name,category) VALUES (9007199254740993,'ELS57REAL-HIGH','High Camera','Media'),(9007199254740994,'ELS57REAL-RETURNED','Returned Camera','Media'); INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date) VALUES (9007199254740995,9007199254740993,'2030-06-01','2030-06-10'); INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date,return_date) VALUES (9007199254740995,9007199254740994,'2030-06-01','2030-06-10','2030-06-03');");
  const before = sql("SELECT count(*) FROM loan WHERE equipment_id IN (9007199254740993,9007199254740994)");
  await signIn(page);
  await page.getByRole('button', { name: 'Add equipment' }).click();
  await page.getByRole('dialog').getByLabel('Inventory code').fill('els57real-high');
  await page.getByLabel('Name', { exact: true }).fill('Preserved draft');
  await page.getByRole('dialog').getByLabel('Category').fill('Media');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('dialog').getByText('Inventory code is already registered.').first()).toBeVisible();
  await expect(page.getByRole('dialog').getByLabel('Inventory code')).toHaveValue('els57real-high');
  await expect(page.getByRole('dialog').getByLabel('Inventory code')).toBeFocused();
  await page.getByRole('button', { name: 'Close' }).click();
  const updated = page.waitForRequest(r => r.method() === 'PUT' && r.url().endsWith('/api/equipment/9007199254740993'));
  const updatedResponse = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/equipment/9007199254740993'));
  await card(page, 'High Camera').getByRole('button', { name: 'Edit details' }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('High Camera Edited');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const sent = await updated;
  expect(sent.url()).toContain('/api/equipment/9007199254740993');
  expect(sent.postData()).toContain('"name":"High Camera Edited"');
  expect(await (await updatedResponse).text()).toContain('"id":9007199254740993');
  expect(sql("SELECT id::text || '|' || name FROM equipment WHERE inventory_code='ELS57REAL-HIGH'")).toBe('9007199254740993|High Camera Edited');
  for (const [name, highId] of [['High Camera Edited', '9007199254740993'], ['Returned Camera', '9007199254740994']] as const) {
    const request = page.waitForRequest(r => r.url().includes(`/api/loans?equipmentId=${highId}`));
    await card(page, name).getByRole('button', { name: 'Delete item' }).click();
    expect((await request).url()).toContain(`equipmentId=${highId}`);
    await expect(page.getByRole('dialog').getByText('has lending history and cannot be deleted')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirm delete' })).toBeDisabled();
    await page.getByRole('button', { name: 'Close' }).click();
  }
  expect(sql("SELECT count(*) FROM equipment WHERE inventory_code IN ('ELS57REAL-HIGH','ELS57REAL-RETURNED')")).toBe('2');
  expect(sql("SELECT count(*) FROM loan WHERE equipment_id IN (9007199254740993,9007199254740994)")).toBe(before);
});

test('a history race rejects deletion without removing the item or its new loan', async ({ page }) => {
  sql("INSERT INTO student(name,email) VALUES ('Synthetic Race Borrower','els57.real@example.test'); INSERT INTO equipment(inventory_code,name,category) VALUES ('ELS57REAL-RACE','Race Camera','Media');");
  await signIn(page);
  await card(page, 'Race Camera').getByRole('button', { name: 'Delete item' }).click();
  await expect(page.getByRole('button', { name: 'Confirm delete' })).toBeEnabled();
  sql("INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date) SELECT s.id,e.id,'2030-06-01','2030-06-10' FROM student s,equipment e WHERE s.email='els57.real@example.test' AND e.inventory_code='ELS57REAL-RACE';");
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByRole('dialog').getByText('has lending history and cannot be deleted')).toBeVisible();
  expect(sql("SELECT count(*) FROM equipment WHERE inventory_code='ELS57REAL-RACE'")).toBe('1');
  expect(sql("SELECT count(*) FROM loan WHERE equipment_id=(SELECT id FROM equipment WHERE inventory_code='ELS57REAL-RACE')")).toBe('1');
});

test('missing staff access and a failed inventory read never render zero inventory', async ({ page, request }) => {
  const missing = await request.get('http://127.0.0.1:18132/api/equipment');
  expect(missing.status()).toBe(401);
  await signIn(page);
  await page.route('**/api/equipment', route => route.abort('failed'));
  await page.getByRole('button', { name: 'Refresh inventory' }).click();
  await expect(page.getByRole('heading', { name: 'Inventory unavailable' })).toBeVisible();
  await expect(page.getByText('0 of 0 loaded items')).toHaveCount(0);
  await page.unroute('**/api/equipment');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('complete loaded snapshot')).toBeVisible();
});

test('an older inventory response cannot replace a newer complete snapshot', async ({ page }) => {
  sql("INSERT INTO equipment(inventory_code,name,category) VALUES ('ELS57REAL-OLD','Old Camera','Media');");
  await signIn(page);
  let requests = 0;
  let releaseOld: (() => void) | undefined;
  await page.route('**/api/equipment', async route => {
    if (route.request().method() !== 'GET') return route.continue();
    requests++;
    if (requests !== 1) return route.continue();
    const old = await route.fetch();
    await new Promise<void>(resolve => { releaseOld = resolve; });
    try { await route.fulfill({ response: old }); } catch { /* The superseded browser request may already be aborted. */ }
  });
  await page.getByRole('button', { name: 'Refresh inventory' }).click();
  await expect.poll(() => Boolean(releaseOld)).toBe(true);
  sql("INSERT INTO equipment(inventory_code,name,category) VALUES ('ELS57REAL-NEW','New Camera','Media');");
  await page.getByRole('button', { name: 'Refresh inventory' }).click();
  await expect(card(page, 'New Camera')).toBeVisible();
  releaseOld?.();
  await expect(card(page, 'New Camera')).toBeVisible();
  expect(requests).toBe(2);
});

test('lost real create response cannot claim success or replay a double click', async ({ page }) => {
  await signIn(page);
  let attempts = 0;
  await page.route('**/api/equipment', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    attempts++;
    const response = await route.fetch({ headers: { ...await route.request().allHeaders(), Origin: 'http://127.0.0.1:14132', 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors' } });
    expect(response.status()).toBe(201);
    await route.abort('failed');
  });
  await page.getByRole('button', { name: 'Add equipment' }).click();
  await page.getByRole('dialog').getByLabel('Inventory code').fill(`${PREFIX}-UNKNOWN`);
  await page.getByLabel('Name', { exact: true }).fill('Uncertain Camera');
  await page.getByRole('dialog').getByLabel('Category').fill('Media');
  await page.getByRole('button', { name: 'Add item' }).dblclick();
  await expect(page.getByRole('dialog').getByText('could not confirm the result')).toBeVisible();
  await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toBeDisabled();
  expect(attempts).toBe(1);
  expect(sql("SELECT count(*) FROM equipment WHERE inventory_code='ELS57REAL-UNKNOWN'")).toBe('1');
  await expect(page.getByRole('button', { name: 'Add item' })).toBeDisabled();
  await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toHaveValue('Uncertain Camera');
  await expect(page.getByRole('status').filter({ hasText: 'added in the refreshed inventory' })).toHaveCount(0);
});

for (const width of [360, 768, 1440]) {
  test(`real equipment layout and keyboard dialog at ${width}px`, async ({ page }, testInfo) => {
    sql("INSERT INTO equipment(inventory_code,name,category,description) VALUES ('ELS57REAL-VIEW','<script>alert(1)</script> Camera','Media','<img src=x onerror=alert(1)>');");
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await expect(card(page, '<script>alert(1)</script> Camera')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(card(page, '<script>alert(1)</script> Camera').locator('script,img')).toHaveCount(0);
    await page.screenshot({ path: `../target/els57-${width}-${testInfo.project.name}.png`, fullPage: true });
    const opener = card(page, '<script>alert(1)</script> Camera').getByRole('button', { name: 'Edit details' });
    await opener.focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: /Edit/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  });
}


test('dashboard availability link is consumed and loan invalidation refreshes without losing the filter', async ({ page }) => {
  sql("INSERT INTO student(name,email) VALUES ('Synthetic Borrower','els57.real@example.test'); INSERT INTO equipment(inventory_code,name,category) VALUES ('ELS57REAL-FREE','Free camera','Media'),('ELS57REAL-BUSY','Busy camera','Media'); INSERT INTO loan(student_id,equipment_id,borrowing_date,due_date) SELECT s.id,e.id,'2030-06-01','2030-06-10' FROM student s,equipment e WHERE s.email='els57.real@example.test' AND e.inventory_code='ELS57REAL-BUSY';");
  await signIn(page);
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.getByRole('link', { name: 'Browse available equipment' }).click();
  await expect(page).toHaveURL(/equipment\?available=true$/);
  await expect(page.getByRole('combobox', { name: 'Availability', exact: true })).toHaveValue('available');
  await expect(card(page, 'Free camera')).toBeVisible();
  await expect(card(page, 'Busy camera')).toHaveCount(0);
  sql("UPDATE loan SET return_date='2030-06-03' WHERE equipment_id=(SELECT id FROM equipment WHERE inventory_code='ELS57REAL-BUSY');");
  await page.evaluate(async () => { const { cache } = await import('/src/shared/api/cache.ts'); cache.afterLoanChange(); });
  await expect(card(page, 'Busy camera')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Availability', exact: true })).toHaveValue('available');
  expect(sql("SELECT count(*) FROM loan WHERE return_date='2030-06-03' AND equipment_id=(SELECT id FROM equipment WHERE inventory_code='ELS57REAL-BUSY')")).toBe('1');
});
