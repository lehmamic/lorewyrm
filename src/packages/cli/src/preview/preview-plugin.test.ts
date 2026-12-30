import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import type { PreviewState } from '@lorewyrm/plugin-preview/protocol';

import { runCli } from '../run-cli.ts';
import { contentPack, copyOfMausritter, editJson, mausritterPack, temporaryFolder, zipOf } from '../test/fixtures.ts';
import { type PreviewOptions, previewPlugin } from './preview-plugin.ts';

let log: MockInstance<typeof console.log>;
let error: MockInstance<typeof console.error>;
const printed = (spy: MockInstance) => spy.mock.calls.flat().join('\n');

beforeEach(() => {
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function standInPage(): string {
  const folder = temporaryFolder();
  writeFileSync(join(folder, 'index.html'), '<title>stand-in</title>');
  return folder;
}

async function start(directory: string, options: Partial<PreviewOptions> = {}) {
  const stop = new AbortController();
  const running = previewPlugin(
    { directory, additions: [], withBrowser: false, ...options },
    { pageFolder: standInPage(), signal: stop.signal },
  );
  running.catch(() => undefined);
  const address = await vi.waitFor(() => {
    const found = /^Preview: (\S+)$/m.exec(printed(log))?.[1];
    expect(found).toBeDefined();
    return found!;
  }, 10_000);
  const state = async () => (await (await fetch(`${address}state`)).json()) as PreviewState;
  const until = (matches: (state: PreviewState) => boolean) =>
    vi.waitFor(async () => {
      const current = await state();
      expect(matches(current)).toBe(true);
      return current;
    }, 10_000);
  const end = async () => {
    stop.abort();
    await running;
  };
  return { address, state, until, end };
}

const built = (state: PreviewState) => state.build.kind === 'done' && state.loaded !== null;

describe('previewPlugin', () => {
  it('builds into a temporary folder, leaves dist alone and removes the folder at the end', async () => {
    const plugin = copyOfMausritter();
    mkdirSync(join(plugin, 'dist'));
    writeFileSync(join(plugin, 'dist/manifest.json'), 'the release');
    const temporary = temporaryFolder();
    const page = standInPage();
    vi.stubEnv('TMPDIR', temporary);
    const stop = new AbortController();
    const running = previewPlugin(
      { directory: plugin, additions: [], withBrowser: false },
      { pageFolder: page, signal: stop.signal },
    );
    await vi.waitFor(() => expect(printed(log)).toContain('Loaded mausritter'), 10_000);
    stop.abort();
    await running;

    expect(readdirSync(temporary)).toEqual([]);
    expect(readdirSync(join(plugin, 'dist'))).toEqual(['manifest.json']);
    expect(readFileSync(join(plugin, 'dist/manifest.json'), 'utf8')).toBe('the release');
  }, 20_000);

  it('offers the examples and the entries of the plugin and of every --with', async () => {
    const plugin = copyOfMausritter();
    cpSync(mausritterPack, join(plugin, 'compendium/mausritter-sample'), { recursive: true });
    const addition = temporaryFolder();
    cpSync(mausritterPack, addition, { recursive: true });
    const values = { lanternOil: { label: { en: 'Lantern oil', de: 'Laternenöl' } } };
    editJson(join(addition, 'pack.json'), (pack: { manifest: { values?: unknown } }) => {
      pack.manifest.values = values;
    });
    const preview = await start(plugin, { additions: [zipOf(addition)] });
    const { loaded } = await preview.until(built);
    await preview.end();

    expect(loaded!.revision).toBe(1);
    expect(loaded!.bundle.manifest.id).toBe('mausritter');
    expect(loaded!.characters.map(({ label }) => label)).toContain('mouse with room left');
    expect(loaded!.compendium).toHaveLength(2);
    expect(loaded!.compendium[1]).toMatchObject({ originalLanguage: 'en', values });
    expect(loaded!.compendium[1]!.entries.map(({ id }) => id)).toContain('mausritter:item:twig-spear');
  }, 20_000);

  it('builds again after a change and keeps the last good package when the build fails', async () => {
    const plugin = copyOfMausritter();
    const source = join(plugin, 'src/system.ts');
    const code = readFileSync(source, 'utf8');
    const preview = await start(plugin);
    await preview.until(built);

    writeFileSync(source, `${code}\nconst broken = ;\n`);
    const failed = await preview.until((state) => state.build.kind === 'failed');
    expect(failed.build).toMatchObject({ message: expect.stringContaining('system.ts') as string });
    expect(failed.loaded!.bundle.script).not.toContain('broken');
    expect(printed(error)).toContain('system.ts');

    writeFileSync(source, `${code}\nexport const marker = 'after the change';\n`);
    const repaired = await preview.until((state) => built(state) && state.loaded!.revision > failed.loaded!.revision);
    expect(repaired.loaded!.bundle.script).toContain('after the change');
    await preview.end();
  }, 40_000);

  it('keeps watching when the first build fails', async () => {
    const plugin = copyOfMausritter();
    const manifest = readFileSync(join(plugin, 'manifest.json'), 'utf8');
    writeFileSync(join(plugin, 'manifest.json'), '{');
    const preview = await start(plugin);
    const failed = await preview.until((state) => state.build.kind === 'failed');
    expect(failed.loaded).toBeNull();

    writeFileSync(join(plugin, 'manifest.json'), manifest);
    await preview.until(built);
    await preview.end();
  }, 30_000);

  it('reads the character of --character again after it changed', async () => {
    const plugin = copyOfMausritter();
    const file = join(temporaryFolder(), 'My Mouse.json');
    const { input } = (JSON.parse(readFileSync(join(plugin, 'golden.json'), 'utf8')) as { input: object }[])[0]!;
    writeFileSync(file, JSON.stringify(input));
    const preview = await start(plugin, { character: file });
    const first = await preview.until(built);
    expect(first.loaded!.characters).toMatchObject([{ id: 'my-mouse', label: 'My Mouse' }]);

    writeFileSync(file, JSON.stringify({ ...input, values: { str: 2 } }));
    await preview.until((state) => state.loaded?.characters[0]?.draft.values['str'] === 2);
    await preview.end();
  }, 30_000);

  it('prints a problem of the page once per build, without control characters', async () => {
    const plugin = copyOfMausritter();
    const preview = await start(plugin);
    await preview.until(built);
    const report = (revision: number) =>
      fetch(`${preview.address}problems`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, operation: 'load', detail: `\u001b[2Jboom\r\n${'x'.repeat(2000)}` }),
      });
    const problems = () => error.mock.calls.map(([line]) => String(line)).filter((line) => line.includes('boom'));

    const reportUntilPrinted = (count: number) =>
      vi.waitFor(async () => {
        const { revision } = (await preview.state()).loaded!;
        await report(revision);
        expect(problems()).toHaveLength(count);
        return revision;
      }, 10_000);

    const first = await reportUntilPrinted(1);
    await report(first);
    expect(problems()).toHaveLength(1);
    expect(problems()[0]).toMatch(/^The plugin failed in load: \[2Jboom x+…$/);
    expect(problems()[0]!.length).toBeLessThan(600);

    editJson<{ name: { en: string } }>(join(plugin, 'manifest.json'), (manifest) => {
      manifest.name.en = 'Renamed Mice';
    });
    await preview.until((state) => built(state) && state.loaded!.revision > first);
    await reportUntilPrinted(2);
    await preview.end();
  }, 30_000);
});

describe('lorewyrm plugin preview', () => {
  const run = (...args: string[]) => runCli(['plugin', 'preview', ...args]);

  it.each(['--tab=a', '--width=wide', '--locale=de'])('refuses %s without --screenshot', async (option) => {
    await expect(run(option)).resolves.toBe(1);
    expect(printed(error)).toContain('works only with --screenshot <folder>');
  });

  it.each([
    ['--width=huge', 'Unknown width "huge", there are narrow, medium, wide.'],
    ['--locale=fr', 'Unknown locale "fr", there are de, en.'],
  ])('refuses %s', async (option, message) => {
    await expect(run('--screenshot', temporaryFolder(), option)).resolves.toBe(1);
    expect(printed(error)).toContain(message);
  });

  it('is listed in the help', async () => {
    await expect(runCli(['--help'])).resolves.toBe(0);
    expect(printed(log)).toContain('lorewyrm plugin preview [folder] [--character <file>]');
  });

  it('refuses a folder that is no plugin', async () => {
    await expect(run(temporaryFolder())).resolves.toBe(1);
    expect(printed(error)).toContain('manifest.json is missing');
  });

  it.each([
    ['--character', 'no-such-file.json', 'does not exist'],
    ['--with', contentPack, 'the pack belongs to dnd-2024, the plugin is mausritter'],
    ['--with', 'no-such-pack', 'does not exist'],
  ])('ends for %s %s', async (option, path, message) => {
    await expect(run(copyOfMausritter(), option, path, '--no-open')).resolves.toBe(1);
    expect(printed(error)).toContain(message);
    expect(printed(log)).not.toContain('Preview:');
  });

  it('refuses a plugin as --with', async () => {
    const plugin = copyOfMausritter();

    await expect(run(plugin, '--with', plugin, '--no-open')).resolves.toBe(1);
    expect(printed(error)).toContain('is no content pack');
  });

  it('says what to do when there is no browser', async () => {
    vi.stubEnv('CHROME_PATH', join(temporaryFolder(), 'chrome'));
    const pictures = join(temporaryFolder(), 'pictures');
    const running = previewPlugin(
      {
        directory: copyOfMausritter(),
        additions: [],
        withBrowser: false,
        screenshots: { folder: pictures, tabs: [], widths: ['narrow'], locales: ['en'] },
      },
      { pageFolder: standInPage() },
    );

    await expect(running).rejects.toThrow('CHROME_PATH points to');
    expect(existsSync(pictures)).toBe(false);
  });

  it('names the build command when the page is missing', async () => {
    await expect(
      previewPlugin(
        { directory: copyOfMausritter(), additions: [], withBrowser: false },
        { pageFolder: temporaryFolder() },
      ),
    ).rejects.toThrow('npm run build --workspace=@lorewyrm/plugin-preview');
  });
});
