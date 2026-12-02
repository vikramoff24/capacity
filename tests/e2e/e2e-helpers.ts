/** Shared steps for the mock-mode e2e specs (Tasks 16–17). */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

/** Fails on any serious or critical axe violation (docs/react-coding-standards.md § 8). */
export async function expectNoBlockingAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
  const where = (v: (typeof blocking)[number]) =>
    v.nodes
      .slice(0, 3)
      .map((n) => `${n.target.join(' ')} ${n.failureSummary ?? ''}`)
      .join(' | ');
  expect(blocking.map((v) => `${v.id}: ${v.help} — ${where(v)}`)).toEqual([]);
}

/** Puts the in-memory database and the simulated Azure DevOps back to the seeded November state. */
export async function resetMockData(page: Page) {
  const response = await page.request.post('/api/dev/reset');
  expect(response.ok()).toBe(true);
}

/** The Timeline cell of a November day, found by its accessible name ("12 Nov: …"). */
export const dayCell = (page: Page, day: number) =>
  page.getByRole('list', { name: 'November 2026' }).getByRole('button', { name: new RegExp(`^${day} Nov:`) });
