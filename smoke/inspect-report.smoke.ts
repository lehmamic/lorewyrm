import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { expect, type Page, test } from '@playwright/test';

import { collectErrors } from './collect-errors';
import { repositoryRoot } from './paths';

const fixtures = join(repositoryRoot, 'src/packages/plugin-api/fixtures');
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let folder: string;

function writeReport(name: string, ...args: string[]): string {
  const file = join(folder, `${name}.html`);
  execFileSync(process.execPath, [join(repositoryRoot, 'tooling/lorewyrm.ts'), 'inspect', ...args, '--output', file]);
  return pathToFileURL(file).href;
}

async function expectAccessible(page: Page) {
  await page.evaluate(axe);
  const violations = await page.evaluate(async () => {
    const { run } = (
      globalThis as unknown as {
        axe: { run: () => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> };
      }
    ).axe;
    return (await run()).violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`);
  });
  expect(violations).toEqual([]);
}

test.beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'lorewyrm-smoke-report-'));
});

test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

for (const colorScheme of ['dark', 'light'] as const) {
  test(`the report of a plugin is accessible in ${colorScheme}`, async ({ page }) => {
    const collector = collectErrors(page);
    await page.emulateMedia({ colorScheme });
    const pack = join(fixtures, 'content-packs/mausritter-sample');
    await page.goto(writeReport('plugin', join(fixtures, 'plugins/mausritter'), '--compare', pack));

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const name of ['Content', 'Relations', 'Functions', 'Comparison']) {
      await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
    }
    await page.evaluate(() => document.querySelectorAll('details').forEach((element) => (element.open = true)));
    await expectAccessible(page);
    collector.expectNone();
  });
}

test('the report of a pack can be searched and keeps its filters in the address', async ({ page }) => {
  const collector = collectErrors(page);
  await page.goto(writeReport('pack', join(fixtures, 'content-packs/dnd-2024-sample')));
  const row = (name: string) => page.locator('tr[data-text]').filter({ hasText: name });

  await page.getByRole('searchbox', { name: 'Search' }).fill('glutpfeil');
  await expect(row('Ember Dart')).toBeVisible();
  await expect(row('Frost Veil')).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('1 entry found');

  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search' })).toHaveValue('glutpfeil');
  await expect(row('Ember Dart')).toBeVisible();

  await page.getByRole('checkbox', { name: 'Only with gaps' }).check();
  await expect(row('Ember Dart')).toBeHidden();

  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  collector.expectNone();
});
