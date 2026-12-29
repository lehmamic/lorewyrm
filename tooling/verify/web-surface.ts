import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Browser, Page } from '@playwright/test';

import { webBuildFolder } from './instance.ts';
import { people, type Person } from './issuer.ts';
import { createRecorder } from './recorder.ts';
import type { PageSize, Surface } from './surface.ts';

const wrappingWidth = 640;
const toolRailWidth = 48;
const millimetresPerPoint = 25.4 / 72;

function readPageSizes(pdf: string): PageSize[] {
  return pdf
    .split('endobj')
    .filter((object) => /\/Type\s*\/Page\b/.test(object))
    .map((object) => {
      const [, width, height] = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(object) ?? [];
      return { width: Number(width) * millimetresPerPoint, height: Number(height) * millimetresPerPoint };
    });
}

function builtWorker(): string {
  try {
    return readFileSync(join(webBuildFolder, 'sw.js'), 'utf8');
  } catch {
    return '';
  }
}

async function forgetCachedApp(page: Page) {
  await page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
    await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
  });
}

export function createWebSurface(page: Page, person: Person, webUrl: string): Surface {
  let worker = builtWorker();
  return {
    name: 'web',
    page,
    recorder: createRecorder(page),
    open: async (path) => {
      await page.goto(new URL(path, webUrl).href);
    },
    resize: (width, height) => page.setViewportSize({ width, height }),
    layoutWidths: [375, wrappingWidth, wrappingWidth + toolRailWidth, 1024, 1440, 1920],
    setOffline: (isOffline) => page.context().setOffline(isOffline),
    printPages: async () => {
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      return readPageSizes(pdf.toString('latin1'));
    },
    // The service worker of the window would go on showing the build from before "rebuild-web"
    beforeDrive: async () => {
      const built = builtWorker();
      if (built !== worker && page.url().startsWith(webUrl)) {
        await forgetCachedApp(page);
        worker = built;
      }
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
