import { expect, type Page } from '@playwright/test';

export type ErrorCollector = {
  errors: string[];
  allow: (url: string) => void;
  expectNone: () => void;
};

export function collectErrors(page: Page): ErrorCollector {
  const errors: string[] = [];
  const allowedUrls = new Set<string>();

  page.on('pageerror', (error) => errors.push(`Uncaught error: ${error.stack ?? error.message}`));
  page.on('crash', () => errors.push('The page crashed.'));
  page.on('console', (message) => {
    if (message.type() !== 'error' || allowedUrls.has(message.location().url)) {
      return;
    }
    const { url, lineNumber } = message.location();
    errors.push(`Console error: ${message.text()}${url ? ` (${url}:${lineNumber})` : ''}`);
  });

  return {
    errors,
    allow: (url) => allowedUrls.add(url),
    expectNone: () => expect(errors, 'errors on the page').toEqual([]),
  };
}

export async function expectRendered(page: Page) {
  await expect(page.locator('#root')).not.toBeEmpty();
}

export async function expectSignInPage(page: Page) {
  await expectRendered(page);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
}

export async function expectAppShell(page: Page) {
  await expectRendered(page);
  await expect(page.getByRole('navigation', { name: 'Areas' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
