import { expect, type Page } from '@playwright/test';

const workspaces: Record<string, { path: string; heading: string }> = {
  Overview: { path: '/overview', heading: 'Keep good things moving.' },
  Equipment: { path: '/equipment', heading: 'Equipment' },
  Students: { path: '/students', heading: 'The people behind every loan.' },
  Loans: { path: '/loans', heading: 'Every handover, taken care of.' }
};

export async function waitForWorkspace(page: Page, name: string, timeout = 5_000) {
  const target = workspaces[name];
  if (!target) throw new Error(`Unknown workspace: ${name}`);
  await expect(page).toHaveURL(url => url.pathname === target.path, { timeout });
  await expect(page.getByRole('heading', { level: 1, name: target.heading, exact: true })).toBeVisible({ timeout });
  await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page', { timeout });
}
