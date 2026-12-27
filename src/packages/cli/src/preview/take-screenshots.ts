import { setTimeout as sleep } from 'node:timers/promises';

import type {
  PreviewAddressParameters,
  PreviewPictureValue,
  PreviewReport,
  PreviewStartTab,
} from '@lorewyrm/plugin-preview/protocol';

import { type Browser, launchBrowser } from './launch-browser.ts';
import { printable } from './printable.ts';

export const widths = { narrow: 390, medium: 820, wide: 1440 };
export type Width = keyof typeof widths;
export const pictureLocales = ['de', 'en'] as const;
export type PictureLocale = (typeof pictureLocales)[number];

const parameters: PreviewAddressParameters = {
  character: 'character',
  tab: 'tab',
  actions: 'actions',
  entries: 'entries',
  language: 'language',
  workflow: 'workflow',
  step: 'step',
  picture: 'picture',
};
const pictureValue: PreviewPictureValue = '1';
const startTab: PreviewStartTab = '_start';
const viewportHeight = 900;
const pollMs = 50;
const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// Why: Chrome cuts or garbles a picture with a longer side.
const maxChromeSide = 16_384;

export type Picture = { name: string; content: Buffer };

export type Shoot = {
  executable: string;
  address: string;
  character: string;
  tabs: readonly string[];
  widths: readonly Width[];
  locales: readonly PictureLocale[];
  readyTimeoutMs?: number;
  maxHeight?: number;
  signal: AbortSignal;
  throwIfPluginFailed: () => void;
};

type View = { tab?: string; width: Width; locale: PictureLocale };

export async function takeScreenshots(shoot: Shoot): Promise<Picture[]> {
  const browser = launchBrowser(shoot.executable);
  let closing: Promise<void> | undefined;
  const close = () => (closing ??= browser.close());
  const stop = () => void close();
  shoot.signal.addEventListener('abort', stop);
  try {
    shoot.signal.throwIfAborted();
    const tabsAt = new Map<Width, string[]>();
    for (const width of shoot.widths) {
      const view = { width, locale: shoot.locales[0]! };
      tabsAt.set(width, await withPage(browser, shoot, view, (_, tabs) => Promise.resolve(tabs)));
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
          const view = { tab: tab === tabs[0] ? undefined : tab, width, locale };
          const name = `${[shoot.character, tab, width, locale].filter(Boolean).join('-')}.png`;
          const content = await withPage(browser, shoot, view, (session) =>
            capture(browser, session, shoot, { name, width }),
          );
          pictures.push({ name, content });
        }
      }
    }
    return pictures;
  } catch (error) {
    shoot.signal.throwIfAborted();
    throw error;
  } finally {
    shoot.signal.removeEventListener('abort', stop);
    await close();
  }
}

async function withPage<T>(
  browser: Browser,
  shoot: Shoot,
  { tab, width, locale }: View,
  action: (session: string, tabs: string[]) => Promise<T>,
): Promise<T> {
  const { targetId } = await browser.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send<{ sessionId: string }>('Target.attachToTarget', {
    targetId,
    flatten: true,
  });
  await browser.send(
    'Emulation.setDeviceMetricsOverride',
    { width: widths[width], height: viewportHeight, deviceScaleFactor: 1, mobile: false },
    sessionId,
  );
  await browser.send(
    'Emulation.setEmulatedMedia',
    { features: [{ name: 'prefers-color-scheme', value: 'dark' }] },
    sessionId,
  );

  const url = new URL(shoot.address);
  url.searchParams.set(parameters.character, shoot.character);
  if (tab) {
    url.searchParams.set(parameters.tab, tab);
  }
  url.searchParams.set(parameters.language, locale);
  url.searchParams.set(parameters.picture, pictureValue);
  await browser.send('Page.navigate', { url: url.href }, sessionId);

  const result = await action(sessionId, await readyTabs(browser, sessionId, shoot));
  await browser.send('Target.closeTarget', { targetId });
  return result;
}

async function readyTabs(browser: Browser, session: string, shoot: Shoot): Promise<string[]> {
  const { readyTimeoutMs = 30_000 } = shoot;
  const deadline = performance.now() + readyTimeoutMs;
  while (performance.now() < deadline) {
    shoot.signal.throwIfAborted();
    const report = await evaluate<PreviewReport | null>(browser, session, 'window.lorewyrmPreview ?? null');
    shoot.throwIfPluginFailed();
    if (report?.kind === 'failed') {
      throw new Error(`The preview failed: ${printable(report.message, 500)}`);
    }
    if (report?.kind === 'ready') {
      // Why: a round trip to the server, so that a problem the page has just sent has arrived.
      await evaluate(browser, session, "fetch('/state').then(() => true)");
      shoot.throwIfPluginFailed();
      const unusable = report.tabs.find((tab) => tab !== startTab && !slug.test(tab));
      if (unusable !== undefined) {
        throw new Error(`The sheet has a tab with the id "${printable(unusable, 80)}", which cannot name a picture.`);
      }
      return report.tabs;
    }
    await sleep(pollMs);
  }
  throw new Error(`The preview was not ready within ${readyTimeoutMs / 1000} seconds.`);
}

async function evaluate<T>(browser: Browser, session: string, expression: string): Promise<T | null> {
  const { result } = await browser.send<{ result?: { value?: T } }>(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    session,
  );
  return result?.value ?? null;
}

async function capture(
  browser: Browser,
  session: string,
  { maxHeight = maxChromeSide }: Shoot,
  { name, width }: { name: string; width: Width },
): Promise<Buffer> {
  const { cssContentSize } = await browser.send<{ cssContentSize: { height: number } }>(
    'Page.getLayoutMetrics',
    {},
    session,
  );
  const height = Math.ceil(cssContentSize.height);
  if (height > maxHeight) {
    throw new Error(`${name} would be ${height} pixels high, Chrome takes no picture higher than ${maxHeight}.`);
  }
  const { data } = await browser.send<{ data: string }>(
    'Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: widths[width], height, scale: 1 } },
    session,
  );
  return Buffer.from(data, 'base64');
}
