import type { PreviewStartTab } from '@lorewyrm/plugin-preview/protocol';

import { type Browser, launchBrowser } from './launch-browser.ts';
import {
  openPage,
  type PageSettings,
  type PictureLocale,
  pictureValue,
  type PreviewPage,
  type Query,
  type ReadyReport,
  type Width,
} from './preview-page.ts';
import { printable } from './printable.ts';

const startTab: PreviewStartTab = '_start';
const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const fileName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export type Picture = { name: string; content: Buffer };

export type Shoot = PageSettings & {
  executable: string;
  character: string;
  tabs: readonly string[];
  widths: readonly Width[];
  locales: readonly PictureLocale[];
  // Pictures of the steps of a workflow instead of the sheet.
  workflow?: { id: string; steps: readonly string[] };
};

type View = { query: Query; width: Width; locale: PictureLocale };

async function withPage<T>(
  browser: Browser,
  shoot: Shoot,
  { query, width, locale }: View,
  action: (page: PreviewPage, report: ReadyReport) => Promise<T>,
): Promise<T> {
  const page = await openPage(browser, shoot, width);
  await page.load({ ...query, character: shoot.character, language: locale, picture: pictureValue });
  const result = await action(page, await page.ready());
  await page.close();
  return result;
}

function usableTabs({ tabs }: ReadyReport): string[] {
  const unusable = tabs.find((tab) => tab !== startTab && !slug.test(tab));
  if (unusable !== undefined) {
    throw new Error(`The sheet has a tab with the id "${printable(unusable, 80)}", which cannot name a picture.`);
  }
  return tabs;
}

async function sheetPictures(browser: Browser, shoot: Shoot): Promise<Picture[]> {
  const tabsAt = new Map<Width, string[]>();
  for (const width of shoot.widths) {
    const view = { query: {}, width, locale: shoot.locales[0]! };
    tabsAt.set(width, await withPage(browser, shoot, view, (_, report) => Promise.resolve(usableTabs(report))));
  }
  const sheetTabs = [...new Set([...tabsAt.values()].flat())];
  const unknown = shoot.tabs.filter((tab) => !sheetTabs.includes(tab));
  if (unknown.length > 0) {
    const known = sheetTabs.length > 0 ? `its tabs are ${sheetTabs.join(', ')}` : 'it has no tabs';
    throw new Error(`The sheet has no tab ${unknown.join(', ')}, ${known}.`);
  }
  const chosen = shoot.tabs.length > 0 ? shoot.tabs : sheetTabs;

  const pictures: Picture[] = [];
  for (const tab of chosen.length > 0 ? chosen : [undefined]) {
    for (const width of shoot.widths) {
      const tabs = tabsAt.get(width)!;
      if (tab !== undefined && !tabs.includes(tab)) {
        continue;
      }
      for (const locale of shoot.locales) {
        const view = { query: { tab: tab === tabs[0] ? undefined : tab }, width, locale };
        const name = `${[shoot.character, tab, width, locale].filter(Boolean).join('-')}.png`;
        const content = await withPage(browser, shoot, view, (page) => page.capture(name));
        pictures.push({ name, content });
      }
    }
  }
  return pictures;
}

async function stepPictures(browser: Browser, shoot: Shoot, { id, steps }: NonNullable<Shoot['workflow']>) {
  const first = { query: { workflow: id }, width: shoot.widths[0]!, locale: shoot.locales[0]! };
  const chosen =
    steps.length > 0
      ? steps
      : await withPage(browser, shoot, first, (_, report) =>
          Promise.resolve((report.workflow?.steps ?? []).map((step) => step.id)),
        );
  if (chosen.length === 0) {
    throw new Error(`The workflow ${printable(id, 80)} shows no step.`);
  }
  const unusable = [id, ...chosen].find((part) => !fileName.test(part));
  if (unusable !== undefined) {
    throw new Error(`The id "${printable(unusable, 80)}" cannot name a picture.`);
  }

  const pictures: Picture[] = [];
  for (const step of chosen) {
    for (const width of shoot.widths) {
      for (const locale of shoot.locales) {
        const name = `${shoot.character}-${id}-${step}-${width}-${locale}.png`;
        const view = { query: { workflow: id, step }, width, locale };
        const content = await withPage(browser, shoot, view, (page, report) => {
          if (report.workflow?.step !== step) {
            throw new Error(`The preview does not show the step ${step} of ${id}, there is no picture of it.`);
          }
          return page.capture(name);
        });
        pictures.push({ name, content });
      }
    }
  }
  return pictures;
}

export async function takeScreenshots(shoot: Shoot): Promise<Picture[]> {
  const browser = launchBrowser(shoot.executable);
  let closing: Promise<void> | undefined;
  const close = () => (closing ??= browser.close());
  const stop = () => void close();
  shoot.signal.addEventListener('abort', stop);
  try {
    shoot.signal.throwIfAborted();
    return await (shoot.workflow ? stepPictures(browser, shoot, shoot.workflow) : sheetPictures(browser, shoot));
  } catch (error) {
    shoot.signal.throwIfAborted();
    throw error;
  } finally {
    shoot.signal.removeEventListener('abort', stop);
    await close();
  }
}
