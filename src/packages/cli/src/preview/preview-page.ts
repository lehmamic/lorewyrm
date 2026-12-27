import { setTimeout as sleep } from 'node:timers/promises';

import type { PreviewAddressParameters, PreviewPictureValue, PreviewReport } from '@lorewyrm/plugin-preview/protocol';

import { type AxNode, type ProtocolNode, readTree } from './accessibility-tree.ts';
import type { Browser } from './launch-browser.ts';
import { printable } from './printable.ts';

export const widths = { narrow: 390, medium: 820, wide: 1440 };
export type Width = keyof typeof widths;
export const pictureLocales = ['de', 'en'] as const;
export type PictureLocale = (typeof pictureLocales)[number];

export const parameters: PreviewAddressParameters = {
  character: 'character',
  tab: 'tab',
  actions: 'actions',
  entries: 'entries',
  language: 'language',
  workflow: 'workflow',
  step: 'step',
  picture: 'picture',
};
export const pictureValue: PreviewPictureValue = '1';

const viewportHeight = 900;
const pollMs = 50;
// Why: Chrome cuts or garbles a picture with a longer side.
const maxChromeSide = 16_384;

export type PageSettings = {
  address: string;
  readyTimeoutMs?: number;
  maxHeight?: number;
  signal: AbortSignal;
  throwIfPluginFailed: () => void;
};

export type Query = Partial<Record<keyof PreviewAddressParameters, string | undefined>>;

export type ReadyReport = Extract<PreviewReport, { kind: 'ready' }>;

export type PreviewPage = Awaited<ReturnType<typeof openPage>>;

export async function openPage(browser: Browser, settings: PageSettings, initialWidth: Width) {
  const { targetId } = await browser.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send<{ sessionId: string }>('Target.attachToTarget', {
    targetId,
    flatten: true,
  });
  const send = <T>(method: string, params: object = {}) => browser.send<T>(method, params, sessionId);
  let width = initialWidth;

  const resize = (height: number) =>
    send('Emulation.setDeviceMetricsOverride', { width: widths[width], height, deviceScaleFactor: 1, mobile: false });
  const setWidth = async (next: Width) => {
    width = next;
    await resize(viewportHeight);
  };
  await setWidth(width);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });

  const evaluate = async <T>(expression: string): Promise<T | null> => {
    const { result, exceptionDetails } = await send<{
      result?: { value?: T };
      exceptionDetails?: { exception?: { description?: string } };
    }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) {
      throw new Error(`The preview failed: ${printable(exceptionDetails.exception?.description ?? 'unknown', 500)}`);
    }
    return result?.value ?? null;
  };

  // Ready has to hold for this many looks in a row, so that what an input starts has begun.
  const ready = async (looks = 1): Promise<ReadyReport> => {
    const { readyTimeoutMs = 30_000 } = settings;
    const deadline = performance.now() + readyTimeoutMs;
    let last = '';
    let seen = 0;
    while (performance.now() < deadline) {
      settings.signal.throwIfAborted();
      const report = await evaluate<PreviewReport>('window.lorewyrmPreview ?? null');
      settings.throwIfPluginFailed();
      if (report?.kind === 'failed') {
        throw new Error(`The preview failed: ${printable(report.message, 500)}`);
      }
      const next = report?.kind === 'ready' ? JSON.stringify(report) : '';
      seen = next && next === last ? seen + 1 : next ? 1 : 0;
      last = next;
      if (report?.kind === 'ready' && seen >= looks) {
        // Why: a round trip to the server, so that a problem the page has just sent has arrived. An unread body would keep its connection.
        await evaluate("fetch('/', { method: 'HEAD' }).then(() => true)");
        settings.throwIfPluginFailed();
        return report;
      }
      await sleep(pollMs);
    }
    throw new Error(`The preview was not ready within ${readyTimeoutMs / 1000} seconds.`);
  };

  const load = async (query: Query) => {
    const url = new URL(settings.address);
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(parameters[name as keyof PreviewAddressParameters], value);
      }
    }
    await send('Page.navigate', { url: url.href });
  };

  const capture = async (name: string): Promise<Buffer> => {
    const { maxHeight = maxChromeSide } = settings;
    const { cssContentSize } = await send<{ cssContentSize: { height: number } }>('Page.getLayoutMetrics');
    const height = Math.ceil(cssContentSize.height);
    if (height > maxHeight) {
      throw new Error(`${name} would be ${height} pixels high, Chrome takes no picture higher than ${maxHeight}.`);
    }
    // Why: a bar that sticks to the edge of a lower window would cover the middle of the picture. A dialog keeps its window.
    const isDialogOpen = await evaluate<boolean>(
      "document.querySelector('[role=dialog], [role=alertdialog]') !== null",
    );
    if (!isDialogOpen) {
      await resize(Math.max(height, viewportHeight));
    }
    const { data } = await send<{ data: string }>('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: widths[width], height, scale: 1 },
    });
    if (!isDialogOpen) {
      await resize(viewportHeight);
    }
    return Buffer.from(data, 'base64');
  };

  const tree = async (): Promise<AxNode> => {
    const { nodes } = await send<{ nodes: ProtocolNode[] }>('Accessibility.getFullAXTree');
    return readTree(nodes);
  };

  const boxOf = async (backendNodeId: number) => {
    const { model } = await send<{ model: { border: number[] } }>('DOM.getBoxModel', { backendNodeId });
    const [left, top, , , right, bottom] = model.border as [number, number, number, number, number, number];
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  };

  // Answers what lies over the middle of the element, or null when a pointer reaches it.
  const coveredBy = async (objectId: string, x: number, y: number): Promise<string | null> => {
    const { result } = await send<{ result: { value: string | null } }>('Runtime.callFunctionOn', {
      objectId,
      returnByValue: true,
      arguments: [{ value: x }, { value: y }],
      functionDeclaration: `function (x, y) {
        const hit = document.elementFromPoint(x, y);
        if (hit && this.contains(hit)) return null;
        return hit ? (hit.getAttribute('aria-label') || hit.textContent || hit.tagName).slice(0, 80) : 'nothing';
      }`,
    });
    return result.value;
  };

  const click = async ({ id, role, name }: AxNode) => {
    if (id === undefined) {
      throw new Error(`The ${role} "${name}" has no place on the page.`);
    }
    await send('DOM.scrollIntoViewIfNeeded', { backendNodeId: id });
    const { object } = await send<{ object: { objectId: string } }>('DOM.resolveNode', { backendNodeId: id });
    let at = await boxOf(id);
    let cover = await coveredBy(object.objectId, at.x, at.y);
    if (cover !== null) {
      // Why: a sticky bar can lie over an element that is inside the window.
      await send('Runtime.callFunctionOn', {
        objectId: object.objectId,
        functionDeclaration: "function () { this.scrollIntoView({ block: 'center', inline: 'center' }); }",
      });
      at = await boxOf(id);
      cover = await coveredBy(object.objectId, at.x, at.y);
    }
    if (cover !== null) {
      throw new Error(`The ${role} "${name}" cannot be clicked, it is covered by "${printable(cover, 80)}".`);
    }
    const mouse = (type: string, more: object = {}) => send('Input.dispatchMouseEvent', { type, ...at, ...more });
    await mouse('mouseMoved');
    await mouse('mousePressed', { button: 'left', clickCount: 1 });
    await mouse('mouseReleased', { button: 'left', clickCount: 1 });
  };

  const press = async (key: 'Tab' | 'Escape') => {
    const code = key === 'Tab' ? 9 : 27;
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code });
    }
  };

  // Replaces what the focused field holds.
  const insert = async (text: string) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', commands: ['selectAll'] });
    await send('Input.dispatchKeyEvent', { type: 'keyUp' });
    if (text) {
      await send('Input.insertText', { text });
    } else {
      for (const type of ['rawKeyDown', 'keyUp']) {
        await send('Input.dispatchKeyEvent', { type, key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
      }
    }
  };

  const actions = (call: string) => evaluate<unknown>(`window.lorewyrmPreviewActions.${call}`);

  return {
    width: () => width,
    setWidth,
    load,
    ready,
    capture,
    tree,
    click,
    press,
    insert,
    queueDice: async (totals: readonly number[]): Promise<void> =>
      void (await actions(`queueDice(${JSON.stringify(totals)})`)),
    show: async (view: { language: PictureLocale; picture: boolean }): Promise<void> =>
      void (await actions(`show(${JSON.stringify(view)})`)),
    output: () => actions('output()'),
    // The workflow and step that the address of the page names, also when the report says it failed.
    place: async (): Promise<{ workflow: string | null; step: string | null }> => {
      const query = new URLSearchParams((await evaluate<string>('location.search')) ?? '');
      return { workflow: query.get(parameters.workflow), step: query.get(parameters.step) };
    },
    close: () => browser.send('Target.closeTarget', { targetId }),
  };
}
