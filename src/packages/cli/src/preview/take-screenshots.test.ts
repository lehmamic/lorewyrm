import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import { fakeBrowser, type FakeBrowserScript } from '../test/fake-browser.ts';
import { copyOfMausritter, editJson, temporaryFolder } from '../test/fixtures.ts';
import { previewPlugin, type Screenshots } from './preview-plugin.ts';

let log: MockInstance<typeof console.log>;

beforeEach(() => {
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const character = 'mouse-with-a-full-pack-is-encumbered';

function shoot(
  script: FakeBrowserScript,
  {
    directory = copyOfMausritter(),
    signal,
    readyTimeoutMs = 20_000,
    workflow,
    steps,
    ...options
  }: Partial<Screenshots> & Shoot = {},
) {
  const browser = fakeBrowser(script);
  vi.stubEnv('CHROME_PATH', browser.path);
  const page = temporaryFolder();
  writeFileSync(join(page, 'index.html'), '<title>stand-in</title>');
  const folder = join(temporaryFolder(), 'pictures');
  const running = previewPlugin(
    {
      directory,
      additions: [],
      withBrowser: false,
      workflow,
      steps,
      screenshots: { folder, tabs: [], widths: ['narrow', 'medium', 'wide'], locales: ['de', 'en'], ...options },
    },
    { pageFolder: page, signal, readyTimeoutMs },
  );
  const profileRemoved = () => browser.asked().every(({ profile }) => profile === undefined || !existsSync(profile));
  return { running, folder, asked: browser.asked, profileRemoved };
}

type Shoot = { directory?: string; signal?: AbortSignal; readyTimeoutMs?: number; workflow?: string; steps?: string[] };

const navigated = (asked: ReturnType<typeof fakeBrowser>['asked']) =>
  asked()
    .filter(({ method }) => method === 'Page.navigate')
    .map(({ params }) => new URL(params!['url'] as string));

// Why: the stand-in for Chrome is a script with a shebang.
describe.skipIf(process.platform === 'win32')('plugin preview --screenshot', () => {
  it('writes every tab in every width and language of the first example', async () => {
    const { running, folder, asked, profileRemoved } = shoot({ tabs: ['mouse', 'pack'], loadingPolls: 2 });
    await running;

    const names = ['mouse', 'pack'].flatMap((tab) =>
      ['narrow', 'medium', 'wide'].flatMap((width) =>
        ['de', 'en'].map((locale) => `${character}-${tab}-${width}-${locale}.png`),
      ),
    );
    expect(readdirSync(folder).sort()).toEqual(names.sort());
    const picture = new URL(readFileSync(join(folder, `${character}-pack-narrow-en.png`), 'utf8'));
    expect(Object.fromEntries(picture.searchParams)).toEqual({
      character,
      tab: 'pack',
      language: 'en',
      picture: '1',
    });
    expect(log).toHaveBeenCalledWith(`Character: mouse with a full pack is encumbered (${character})`);
    const clips = asked().flatMap(({ method, params }) =>
      method === 'Page.captureScreenshot' ? [params!['clip'] as { width: number; height: number }] : [],
    );
    expect(new Set(clips.map(({ width }) => width))).toEqual(new Set([390, 820, 1440]));
    expect(clips.every(({ height }) => height === 1235)).toBe(true);
    expect(asked()[0]!.arguments).toContain('--remote-debugging-pipe');
    expect(asked()[0]!.arguments!.join(' ')).not.toMatch(/no-sandbox|remote-debugging-port/);
    expect(profileRemoved()).toBe(true);
  }, 30_000);

  it('leaves out no tab without saying so', async () => {
    const { running, folder } = shoot({ tabs: ['mouse', 'Back Pack'] });

    await expect(running).rejects.toThrow('The sheet has a tab with the id "Back Pack", which cannot name a picture.');
    expect(existsSync(folder)).toBe(false);
  });

  it('opens a new page for every picture, and only the chosen ones', async () => {
    const { running, folder, asked } = shoot(
      { tabs: ['mouse', 'pack'] },
      { tabs: ['mouse'], widths: ['wide'], locales: ['de'] },
    );
    await running;

    expect(readdirSync(folder)).toEqual([`${character}-mouse-wide-de.png`]);
    expect(navigated(asked)).toHaveLength(2);
    expect(navigated(asked).every((url) => !url.searchParams.has('tab'))).toBe(true);
    expect(asked().filter(({ method }) => method === 'Target.createTarget')).toHaveLength(2);
  }, 30_000);

  const narrowTabs = { 390: ['mouse', '_start', 'pack'], 820: ['mouse', '_start', 'pack'], 1440: ['mouse', 'pack'] };

  it('pictures every tab only in the widths that have it', async () => {
    const { running, folder } = shoot({ tabsAt: narrowTabs }, { locales: ['en'] });
    await running;

    expect(readdirSync(folder).sort()).toEqual(
      [
        'mouse-narrow',
        'mouse-medium',
        'mouse-wide',
        '_start-narrow',
        '_start-medium',
        'pack-narrow',
        'pack-medium',
        'pack-wide',
      ]
        .map((part) => `${character}-${part}-en.png`)
        .sort(),
    );
    const tabOf = (name: string) =>
      new URL(readFileSync(join(folder, `${character}-${name}-en.png`), 'utf8')).searchParams.get('tab');
    expect(tabOf('_start-narrow')).toBe('_start');
    expect(tabOf('mouse-narrow')).toBeNull();
    expect(tabOf('pack-wide')).toBe('pack');
  }, 30_000);

  it('takes a chosen tab that only some of the chosen widths have', async () => {
    const { running, folder } = shoot({ tabsAt: narrowTabs }, { tabs: ['_start'], locales: ['en'] });
    await running;

    expect(readdirSync(folder).sort()).toEqual(
      [`${character}-_start-medium-en.png`, `${character}-_start-narrow-en.png`].sort(),
    );
  }, 30_000);

  it('refuses a tab that no chosen width has', async () => {
    const { running, folder } = shoot({ tabsAt: narrowTabs }, { tabs: ['_start'], widths: ['wide'] });

    await expect(running).rejects.toThrow('no tab _start, its tabs are mouse, pack.');
    expect(existsSync(folder)).toBe(false);
  }, 30_000);

  it('leaves the tab out of the name for a sheet without tabs', async () => {
    const { running, folder } = shoot({}, { widths: ['narrow'], locales: ['en'] });
    await running;

    expect(readdirSync(folder)).toEqual([`${character}-narrow-en.png`]);
  }, 30_000);

  it.each<[string, FakeBrowserScript, Partial<Screenshots> & Shoot, string]>([
    ['an unknown tab', { tabs: ['mouse'] }, { tabs: ['mouse', 'spells'] }, 'no tab spells, its tabs are mouse.'],
    ['a failed preview', { failure: 'no sheet' }, {}, 'The preview failed: no sheet'],
    ['a preview that is never ready', { loadingPolls: 1e6 }, { readyTimeoutMs: 2000 }, 'not ready within 2 seconds'],
    ['an error of the plugin', { problem: 'ran out of time' }, {}, 'failed in deriveStats: ran out of time'],
    ['a picture that is too high', { height: 20_000 }, {}, 'would be 20000 pixels high'],
  ])(
    'writes nothing for %s',
    async (_, script, options, message) => {
      const { running, folder, profileRemoved } = shoot(script, options);

      await expect(running).rejects.toThrow(message);
      expect(existsSync(folder)).toBe(false);
      expect(profileRemoved()).toBe(true);
    },
    30_000,
  );

  it('stops the browser when it is interrupted', async () => {
    const stop = new AbortController();
    const { running, folder, asked, profileRemoved } = shoot({ loadingPolls: 1e6 }, { signal: stop.signal });
    await vi.waitFor(() => expect(navigated(asked)).toHaveLength(1), 10_000);
    stop.abort();

    await expect(running).rejects.toThrow('Stopped before the end.');
    expect(existsSync(folder)).toBe(false);
    expect(profileRemoved()).toBe(true);
  }, 30_000);

  const withWorkflow = () => {
    const directory = copyOfMausritter();
    editJson<{ workflows?: unknown[] }>(join(directory, 'pack.json'), (pack) => {
      pack.workflows = [
        {
          id: 'create',
          kind: 'create',
          label: { en: 'Create' },
          steps: [{ id: 'mouse', kind: 'review', label: { en: 'Mouse' } }],
        },
      ];
    });
    return directory;
  };

  it('pictures every step of a workflow and starts an empty character for one that creates', async () => {
    const { running, folder, asked } = shoot(
      { steps: ['mouse', 'items'] },
      { directory: withWorkflow(), workflow: 'create', widths: ['wide'], locales: ['en'] },
    );
    await running;

    expect(readdirSync(folder).sort()).toEqual(['_new-create-items-wide-en.png', '_new-create-mouse-wide-en.png']);
    expect(navigated(asked).at(-1)!.searchParams.get('step')).toBe('items');
    expect(navigated(asked).at(-1)!.searchParams.get('character')).toBe('_new');
  }, 30_000);

  it('takes no picture of a step under a wrong name', async () => {
    const { running, folder } = shoot(
      { steps: ['mouse', 'items'], shownStep: 'mouse' },
      { directory: withWorkflow(), workflow: 'create', steps: ['items'], widths: ['wide'], locales: ['en'] },
    );

    await expect(running).rejects.toThrow('does not show the step items of create');
    expect(existsSync(folder)).toBe(false);
  }, 30_000);

  it('refuses a workflow that the plugin does not have', async () => {
    const { running, asked } = shoot({}, { directory: withWorkflow(), workflow: 'level-up' });

    await expect(running).rejects.toThrow('There is no workflow level-up, there are: create.');
    expect(asked()).toEqual([]);
  }, 30_000);

  it('ends without a character', async () => {
    const plugin = copyOfMausritter();
    editJson<{ operation: string }[]>(join(plugin, 'golden.json'), (cases) => {
      cases.splice(0, cases.length, ...cases.filter(({ operation }) => operation !== 'deriveStats'));
    });
    const { running } = shoot({}, { directory: plugin });

    await expect(running).rejects.toThrow('name one with --character <file>');
  }, 30_000);

  it('ends when the build fails', async () => {
    const plugin = copyOfMausritter();
    writeFileSync(join(plugin, 'src/system.ts'), 'const broken = ;');
    const { running, asked } = shoot({}, { directory: plugin });

    await expect(running).rejects.toThrow('system.ts');
    expect(asked()).toEqual([]);
  }, 30_000);

  it('ends with a clear message when the folder cannot be written', async () => {
    const file = join(temporaryFolder(), 'taken');
    writeFileSync(file, '');
    const { running } = shoot({}, { folder: file, widths: ['narrow'], locales: ['en'] });

    await expect(running).rejects.toThrow('The pictures cannot be written to');
  }, 30_000);
});
