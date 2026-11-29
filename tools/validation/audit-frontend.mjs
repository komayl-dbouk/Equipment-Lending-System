import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const requireAudit = createRequire(resolve(root, 'target/audit/bootstrap.cjs'));
const { default: lighthouse, snapshot } = await import(pathToFileURL(requireAudit.resolve('lighthouse')).href);
const { default: puppeteer } = await import(pathToFileURL(requireAudit.resolve('puppeteer-core')).href);
const base = process.env.ELS_PACKAGED_BASE_URL;
if (!base || !process.env.ELS_PACKAGED_STAFF_USER || !process.env.ELS_PACKAGED_STAFF_PASSWORD) throw new Error('Use the owned packaged runner.');
const browser = await puppeteer.launch({ executablePath: process.env.ELS_AUDIT_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-extensions'] });
const profile = { formFactor: 'desktop', screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'simulate', throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 } };
const output = resolve(root, 'target/els67-browser'); mkdirSync(output, { recursive: true });
try {
  const page = await browser.newPage();
  const navigation = [];
  for (let run = 0; run < 3; run++) {
    const result = await lighthouse(`${base}/signin`, { ...profile, onlyCategories: ['performance', 'accessibility'], logLevel: 'error', disableFullPageScreenshot: true }, undefined, page);
    if (!result?.lhr || result.lhr.runtimeError) throw new Error('Lighthouse navigation did not complete.');
    navigation.push({ performance: Math.round(result.lhr.categories.performance.score * 100), accessibility: Math.round(result.lhr.categories.accessibility.score * 100), cls: result.lhr.audits['cumulative-layout-shift'].numericValue });
  }
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(`${base}/signin`);
  await page.waitForSelector('input[autocomplete="username"]');
  await page.type('input[autocomplete="username"]', process.env.ELS_PACKAGED_STAFF_USER);
  await page.type('input[type="password"]', process.env.ELS_PACKAGED_STAFF_PASSWORD);
  await page.click('button[type="submit"]');
  const authenticated = [];
  for (const [screen, path, heading] of [
    ['Overview', '/overview', 'Keep good things moving.'], ['Equipment', '/equipment', 'Equipment'],
    ['Students', '/students', 'The people behind every loan.'], ['Loans', '/loans', 'Every handover, taken care of.']
  ]) {
    const link = `nav a[href="${path}"]`;
    await page.waitForSelector(link, { visible: true });
    await page.click(link);
    await page.waitForFunction((expectedPath, expectedHeading, selector) => {
      const h1 = document.querySelector('main h1');
      return location.pathname === expectedPath && h1?.textContent?.trim() === expectedHeading &&
        h1.getClientRects().length > 0 && !!document.querySelector(`${selector}[aria-current="page"]`);
    }, {}, path, heading, link);
    const result = await snapshot(page, { flags: { ...profile, onlyCategories: ['accessibility'], logLevel: 'error', disableFullPageScreenshot: true } });
    if (!result?.lhr || result.lhr.runtimeError) throw new Error(`Snapshot failed for ${screen}`);
    authenticated.push({ screen, accessibility: Math.round(result.lhr.categories.accessibility.score * 100), failedAudits: Object.entries(result.lhr.audits).filter(([, value]) => value.score !== null && value.score < 1).map(([key]) => key) });
  }
  const median = key => [...navigation.map(value => value[key])].sort((a, b) => a - b)[1];
  const result = { tool: 'Lighthouse 13.6.0', browser: await browser.version(), profile, navigationScope: 'Three public sign-in navigations; navigation resets the tab-memory authentication model.', navigation, medians: { performance: median('performance'), accessibility: median('accessibility'), cls: median('cls') }, authenticatedScope: 'Lighthouse accessibility snapshots retain real signed-in tab state; they do not claim private-page navigation performance.', authenticated, limits: 'Local desktop simulation; scores are not WCAG certification or production latency. Real seeded workflows, two-engine axe and keyboard checks are recorded separately.' };
  writeFileSync(resolve(output, 'lighthouse-summary.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ lighthouseMedians: result.medians, authenticatedAccessibility: authenticated.map(value => [value.screen, value.accessibility]) }));
  if (result.medians.performance < 90 || result.medians.accessibility < 95 || result.medians.cls > 0.1 || authenticated.some(value => value.accessibility < 95)) throw new Error('Declared Lighthouse targets were not met; inspect the sanitized summary.');
} finally { await browser.close(); }
