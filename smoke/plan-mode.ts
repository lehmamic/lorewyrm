import { expect, type Page } from '@playwright/test';

import { smokeIds, smokeNames } from './smoke-graphql';

const planRoute = `/campaigns/${smokeIds.campaign}/plan`;
const minimumReadableZoom = 0.75;

export async function expectPlanMode(page: Page, open: (route: string) => Promise<unknown>) {
  await open(`${planRoute}/${smokeIds.plot}`);

  await expect(page.getByRole('treeitem', { name: smokeNames.plot })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: smokeNames.plot })).toBeVisible();

  const scene = page.getByRole('button', { name: smokeNames.harbourScene, exact: true });
  await expect(scene).toBeVisible();
  await expect(
    page.getByRole('button', { name: `${smokeNames.arrivalScene} leads to ${smokeNames.harbourScene}` }),
  ).toBeAttached();

  const condition = page.locator('.react-flow__edge text');
  await expect(condition).toHaveText('if they stay on deck');
  await expect(condition).toHaveCSS('stroke', 'none');

  const viewport = page.locator('.react-flow__viewport');
  const transform = () => viewport.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform));
  const before = await transform();
  expect(before.a, 'zoom of the scene graph').toBeGreaterThanOrEqual(minimumReadableZoom);

  const pane = page.locator('.react-flow__pane');
  await pane.scrollIntoViewIfNeeded();
  const box = (await pane.boundingBox())!;
  const start = { x: box.x + 16, y: box.y + 16 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y + 40, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await transform()).e - before.e).toBeGreaterThan(40);

  await scene.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: smokeNames.harbourScene })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Comes from' })).toContainText(smokeNames.arrivalScene);
}
