import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';
import { smokeAccent } from './smoke-rule-plugin';

type OpenRoute = (route: string) => Promise<unknown>;

const themeKey = 'dm-tool-theme';
const campaignRoute = `/campaigns/${smokeIds.campaign}`;
const characterRoute = `${campaignRoute}/characters/${smokeIds.character}`;
const appTokens = [
  '--bg',
  '--surface',
  '--surface-2',
  '--surface-3',
  '--surface-overlay',
  '--hover',
  '--active',
  '--border',
  '--border-strong',
  '--text',
  '--text-2',
  '--muted',
  '--success',
  '--warning',
  '--danger',
  '--info',
];

async function accentOf(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).getPropertyValue('--accent').trim().toLowerCase());
}

async function appTokensOf(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluate((element, tokens) => {
    const style = getComputedStyle(element);
    return tokens.map((token) => `${token}: ${style.getPropertyValue(token).trim()}`);
  }, appTokens);
}

async function headingFont(page: Page): Promise<string> {
  return page.locator('h1').evaluate((element) => getComputedStyle(element).fontFamily);
}

export async function expectCampaignTheme(page: Page, open: OpenRoute) {
  const previous = await page.evaluate((key) => localStorage.getItem(key), themeKey);

  for (const mode of ['dark', 'light'] as const) {
    await page.evaluate(([key, value]) => localStorage.setItem(key!, value!), [themeKey, mode]);

    await open('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
    await expect(page.locator('[data-theme-scope]')).toHaveCount(0);
    const neutralAccent = await accentOf(page, 'html');
    expect(await headingFont(page)).not.toContain('Source Serif');

    await open(campaignRoute);
    await expect(page.locator('[data-theme-scope] h1')).toBeVisible();
    expect(await accentOf(page, '[data-theme-scope]'), `${mode} accent`).toBe(smokeAccent[mode].toLowerCase());
    expect(await headingFont(page), `${mode} heading font`).toContain('Source Serif');
    expect(await appTokensOf(page, '[data-theme-scope]'), `${mode} surfaces`).toEqual(await appTokensOf(page, 'html'));
    await expect(page.locator('[data-theme-scope]')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page.locator('[data-theme-scope]')).toHaveCSS('background-image', 'none');
    expect(neutralAccent).not.toBe(smokeAccent[mode].toLowerCase());
    expect(await accentOf(page, 'header'), `${mode} header accent`).toBe(neutralAccent);
  }

  await page.evaluate(
    ([key, value]) => (value === null ? localStorage.removeItem(key!) : localStorage.setItem(key!, value!)),
    [themeKey, previous] as const,
  );
}

export async function expectCharacterPages(page: Page, open: OpenRoute) {
  await open(characterRoute);
  await expect(page.getByRole('region', { name: 'Overview' })).toContainText('Armor Class');

  await open(`/characters/${smokeIds.character}`);
  await expect(page.getByRole('region', { name: 'Overview' })).toContainText('Armor Class');
  await expect(page.getByRole('region', { name: 'Campaign history' })).toBeVisible();

  await open(`${characterRoute}/workflow`);
  await expect(page.getByRole('heading', { level: 2, name: 'Origin: Background' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Soldier' })).toBeChecked();
  await expect(page.getByRole('group', { name: 'Ability Scores' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Your character' })).toContainText('Armor Class');
}

export async function expectStatblockPage(page: Page, open: OpenRoute) {
  await open(`${campaignRoute}/statblocks/${smokeIds.statblock}`);
  await expect(page.getByRole('main')).toContainText('100 XP; PB +2');

  await page.getByRole('button', { name: 'Edit' }).click();
  const preview = page.getByRole('region', { name: 'Stat block preview' });
  await expect(preview).toContainText('100 XP; PB +2');
  await page.getByRole('textbox', { name: 'Name' }).fill('Harbour Captain');
  await expect(preview.getByRole('heading', { name: 'Harbour Captain' })).toBeVisible();
}
