import type { Browser, Page } from '@playwright/test';

import { people, type Person } from './issuer.ts';
import { createRecorder } from './recorder.ts';
import type { Surface } from './surface.ts';

export function createWebSurface(page: Page, person: Person, webUrl: string): Surface {
  return {
    name: 'web',
    page,
    recorder: createRecorder(page),
    open: async (path) => {
      await page.goto(new URL(path, webUrl).href);
    },
    resize: (width, height) => page.setViewportSize({ width, height }),
    // 688 is the width at which lists stop wrapping, 640, plus the rail of the tools.
    layoutWidths: [375, 640, 688, 1024, 1440, 1920],
    setOffline: (isOffline) => page.context().setOffline(isOffline),
    countPrintedPages: async (format) => {
      const pdf = await page.pdf({ format, printBackground: true });
      return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    },
    prepareSignIn: async () => undefined,
    chooseIdentity: () => page.getByRole('button', { name: people[person].name }).click(),
  };
}

export async function openWebSurface(browser: Browser, person: Person, webUrl: string): Promise<Surface> {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    // A person clicks "Copy link", which a browser without a window refuses. Its clipboard is not the one of the computer.
    permissions: ['clipboard-write'],
  });
  return createWebSurface(await context.newPage(), person, webUrl);
}
