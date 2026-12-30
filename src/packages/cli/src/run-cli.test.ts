import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import type { ContentPack, ContentSource, Entry, PluginPack } from '@lorewyrm/plugin-api';

import packageJson from '../package.json' with { type: 'json' };
import { runCli } from './run-cli.ts';
import {
  contentPack,
  copyOfMausritter,
  copyOfMausritterThatNeedsADescription,
  editJson,
  entry,
  temporaryFolder,
  writePack,
} from './test/fixtures.ts';

let log: MockInstance<typeof console.log>;
let error: MockInstance<typeof console.error>;
const printed = (spy: MockInstance) => spy.mock.calls.flat().join('\n');

beforeEach(() => {
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const namedTypesOf = (entries: readonly Entry[]) =>
  [...new Set(entries.map(({ type }) => type))].map((type) => ({
    type,
    name: { en: type, de: type },
    plural: { en: type, de: type },
  }));

describe('runCli', () => {
  it.each([
    [1, 1],
    [0, 0],
  ])('ends a dry run with %i failed characters with exit code %i', async (failed, exitCode) => {
    const claims = Buffer.from(JSON.stringify({ realm_access: { roles: ['package-publisher'] } })).toString(
      'base64url',
    );
    vi.stubEnv('LOREWYRM_PUBLISHER_SECRET', 'secret');
    vi.stubEnv('LOREWYRM_API_URL', 'https://api.example.com');
    vi.stubEnv('LOREWYRM_ISSUER', 'https://auth.example.com/realms/test');
    vi.stubGlobal('fetch', (input: string | URL) => {
      const url = input.toString();
      if (url.endsWith('openid-configuration')) {
        return Promise.resolve(Response.json({ token_endpoint: 'https://auth.example.com/token' }));
      }
      return Promise.resolve(
        url === 'https://auth.example.com/token'
          ? Response.json({ access_token: `header.${claims}.signature` })
          : Response.json({
              kind: 'plugin',
              id: 'migrating',
              version: '1.1.0',
              status: 'imported',
              details: {
                migration: {
                  characters: { ok: 0, failed, waitingForBook: 0 },
                  statblocks: { ok: 0, failed: 0 },
                  failures: [],
                },
              },
            }),
      );
    });
    const archive = join(temporaryFolder(), 'package.zip');
    writeFileSync(archive, 'the server checks this');

    expect(await runCli(['upload', archive, '--dry-run'])).toBe(exitCode);
    expect(printed(exitCode ? error : log)).toContain(`Characters: 0 ok, ${failed} failed`);
  });

  it('prints help and version', async () => {
    expect(await runCli(['--help'])).toBe(0);
    expect(printed(log)).toContain('lorewyrm pack check-options <folder> --plugin <folder>');

    log.mockClear();
    expect(await runCli(['plugin', 'build', '--help'])).toBe(0);
    expect(printed(log)).toMatch(/^Usage: lorewyrm plugin build <folder…>/);

    log.mockClear();
    expect(await runCli(['--version'])).toBe(0);
    expect(printed(log)).toBe(packageJson.version);
  });

  it.each([
    [[], 'Usage: lorewyrm <command>'],
    [['publish'], 'Unknown command "publish"'],
    [['plugin'], 'Unknown command "plugin"'],
    [['plugin', 'publish'], 'Unknown command "plugin publish"'],
    [['constructor'], 'Unknown command "constructor"'],
    [['upload'], 'Usage: lorewyrm upload'],
    [['upload', 'one', 'two'], 'Unexpected argument two'],
    [['upload', 'one', '--force'], 'Usage: lorewyrm upload'],
    [['upload', 'one', '--target'], 'Usage: lorewyrm upload'],
    [['plugin', 'build'], 'Usage: lorewyrm plugin build'],
    [['plugin', 'dev', '.', '--target', 'production'], 'plugin dev uploads only to local'],
    [['plugin', 'dev', '.', '--target', ''], 'plugin dev uploads only to local'],
    [['plugin', 'release'], 'Usage: lorewyrm plugin release <folder…>'],
    [['inspect'], 'Usage: lorewyrm inspect'],
    [['inspect', 'one', 'two'], 'Unexpected argument two'],
    [['inspect', 'one', '--with'], 'Usage: lorewyrm inspect'],
    [['pack', 'validate'], 'Usage: lorewyrm pack validate'],
    [['pack', 'validate', contentPack, '--details'], '--details works only with --plugin <folder>.'],
    [['pack', 'check-options', contentPack], '--plugin <folder> is missing'],
  ])('explains the wrong usage %j', async (args, message) => {
    expect(await runCli(args)).toBe(1);
    expect(printed(error)).toContain(message);
    expect(printed(error)).toContain('Usage: lorewyrm');
  });

  it.each<[string[], string]>([
    [['--tab', 'kit'], '--tab works only with --screenshot <folder>.'],
    [['--flow', 'a.flow', '--tab', 'kit', '--screenshot', 'out'], '--tab does not go with --flow'],
    [['--flow', 'a.flow', '--workflow', 'create', '--step', 'path'], 'does not go with --flow'],
    [['--flow', 'a.flow', '--width', 'wide'], '--width works only with --screenshot <folder>.'],
    [['--output', 'hero.json'], '--output works only with --flow <file>.'],
    [['--step', 'path'], '--step works only with --workflow <id>.'],
    [['--workflow', 'create', '--step', 'path', '--step', 'review'], 'Several --step work only with --screenshot'],
    [['--workflow', 'create', '--tab', 'kit', '--screenshot', 'out'], '--tab does not go with --workflow'],
    [['--workflow', ''], '--workflow needs a value.'],
    [['--flow', ''], '--flow needs a value.'],
  ])('refuses the preview options %j', async (options, message) => {
    expect(await runCli(['plugin', 'preview', ...options])).toBe(1);
    expect(printed(error)).toContain(message);
    expect(printed(error)).toContain('Usage: lorewyrm plugin preview');
  });

  it('runs a command', async () => {
    expect(await runCli(['pack', 'validate', contentPack])).toBe(0);
    expect(await runCli(['plugin', 'build', copyOfMausritter()])).toBe(0);
    expect(printed(log)).toMatch(/is valid\.\nbuilt mausritter /);
  });

  it('warns on build about the types of the entries that the plugin does not name', async () => {
    const plugin = copyOfMausritter();

    expect(await runCli(['plugin', 'build', plugin])).toBe(0);
    expect(printed(error)).toMatch(/entry types? (has|have) no name \(.*item/);

    error.mockClear();
    editJson<PluginPack>(join(plugin, 'pack.json'), (pack) => {
      pack.entryTypes = namedTypesOf(pack.entries);
    });

    expect(await runCli(['plugin', 'build', plugin])).toBe(0);
    expect(printed(error)).not.toContain('entry type');
  });

  it.each([false, true])('checks the types of a pack against its plugin, built: %s', async (isBuilt) => {
    const plugin = copyOfMausritter();
    editJson<PluginPack>(join(plugin, 'pack.json'), (pack) => {
      pack.entryTypes = [{ type: 'spell', name: { en: 'Spell' }, plural: { en: 'Spells' } }];
    });
    if (isBuilt) {
      expect(await runCli(['plugin', 'build', plugin])).toBe(0);
    }
    const folder = isBuilt ? join(plugin, 'dist') : plugin;
    const pack = writePack([entry('mausritter:weather-sign:halo')], { manifest: { system: 'mausritter' } });
    error.mockClear();

    expect(await runCli(['pack', 'validate', pack])).toBe(0);
    expect(printed(error)).toBe('');
    expect(await runCli(['pack', 'validate', pack, '--plugin', folder])).toBe(0);
    expect(printed(error)).toContain('1 entry type has no name (weather-sign)');
    expect(printed(error)).toContain('no name or plural in a language of the plugin (spell: de)');
  });

  it('refuses the plugin of another system', async () => {
    const pack = writePack([entry('test:spell:dim')]);

    expect(await runCli(['pack', 'validate', pack, '--plugin', copyOfMausritter()])).toBe(1);
    expect(printed(error)).toContain('the pack belongs to test, the plugin is mausritter');
  });

  const lantern = 'mausritter:item:lantern';
  const book: ContentSource = { id: 'field-guide', kind: 'book', name: { en: 'Field guide' }, license: 'invented' };

  function pluginWithFreeRules(): string {
    const plugin = copyOfMausritter();
    const free = writePack(
      [
        entry(lantern, { tags: ['glow'], data: { price: 41, weight: 1 } }),
        entry('mausritter:path:keeper', {
          choices: [{ id: 'light', type: 'pick', count: 1, label: { en: 'Light' }, from: { tags: ['glow'] } }],
        }),
      ],
      { manifest: { id: 'free-rules', system: 'mausritter' } },
    );
    cpSync(free, join(plugin, 'compendium/free-rules'), { recursive: true });
    return plugin;
  }

  const bookPack = (changes: Partial<Entry>) =>
    writePack([entry(lantern, { sources: [{ source: 'field-guide' }], ...changes })], {
      manifest: { id: 'field-guide', system: 'mausritter', sources: [book] },
    });

  it('shows what a pack overrides, omits and gets from the plugin, without a value', async () => {
    const pack = bookPack({ data: { price: 73 }, omits: ['data.weight'] });
    const plugin = pluginWithFreeRules();

    expect(await runCli(['pack', 'validate', pack, '--plugin', plugin])).toBe(0);
    expect(printed(log).split('\n').slice(1)).toEqual([
      'field-guide 1.0.0: 1 entry of a book also in the free rules of the plugin',
      '  field           overridden  omitted  from the plugin',
      '  data.price               1        0                0',
      '  data.weight              0        1                0',
      ...[
        'description.de',
        'description.en',
        'name.de       ',
        'name.en       ',
        'summary.de    ',
        'summary.en    ',
      ].map((field) => `  ${field}           1        0                0`),
      '  tags                     0        0                1',
    ]);
    expect(printed(log)).not.toMatch(/41|73/);

    log.mockClear();
    expect(await runCli(['pack', 'validate', pack, '--plugin', plugin, '--details'])).toBe(0);
    expect(printed(log)).toContain(`\n    overridden: ${lantern}\n`);
    expect(printed(log)).toContain(`\n    omitted: ${lantern}\n`);
    expect(printed(log)).toMatch(new RegExp(`\\n    from the plugin: ${lantern}$`));
    expect(printed(log)).not.toMatch(/41|73/);
  });

  it('refuses omits without an effect and an unknown field in it', async () => {
    const plugin = pluginWithFreeRules();

    expect(await runCli(['pack', 'validate', bookPack({ omits: ['data.colour'] }), '--plugin', plugin])).toBe(1);
    expect(printed(error)).toContain(`is invalid:\n- ${lantern}: data.colour in omits has no effect.`);
    expect(printed(log)).toBe('');

    error.mockClear();
    expect(await runCli(['pack', 'validate', bookPack({ omits: ['colour'] }), '--plugin', plugin])).toBe(1);
    expect(printed(error)).toContain('/entries/0/omits/0');
  });

  it('warns about an option that drops out of a choice, and fails only with --strict', async () => {
    const pack = bookPack({ tags: ['own'] });
    const args = ['pack', 'validate', pack, '--plugin', pluginWithFreeRules()];

    expect(await runCli(args)).toBe(0);
    expect(printed(error)).toContain(`Warning: field-guide: ${lantern} has no tag glow, which it has in the plugin`);
    const warnings = printed(error).split('\n').length;

    error.mockClear();
    expect(await runCli([...args, '--strict'])).toBe(1);
    expect(printed(error)).toContain(`${warnings} warnings are errors because of --strict.`);
  });

  it('makes the warnings of a build errors with --strict, and is silent without any', async () => {
    expect(await runCli(['plugin', 'build', copyOfMausritter(), '--strict'])).toBe(1);
    expect(printed(error)).toMatch(/\d+ warnings are errors because of --strict\.$/);

    error.mockClear();
    expect(await runCli(['pack', 'validate', writePack([entry('test:spell:dot')]), '--strict'])).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });

  it('warns about entries without texts and still succeeds', async () => {
    const pack = writePack([
      entry('test:spell:dim', { description: undefined }),
      entry('test:spell:dot', { summary: undefined }),
    ]);

    expect(await runCli(['pack', 'validate', pack])).toBe(0);
    expect(error.mock.calls.flat()).toEqual([
      expect.stringContaining('Warning: 1 entry has no description (test:spell:dim). See all with: lorewyrm inspect'),
      expect.stringContaining('Warning: 1 entry has no summary (test:spell:dot).'),
    ]);

    error.mockClear();
    expect(await runCli(['pack', 'validate', writePack([entry('test:spell:dot')])])).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });

  it('counts every entry of a plugin without texts', async () => {
    const plugin = copyOfMausritter();
    const file = join(plugin, 'pack.json');
    const ids = (JSON.parse(readFileSync(file, 'utf8')) as PluginPack).entries.map(({ id }) => id);

    expect(await runCli(['plugin', 'build', plugin])).toBe(0);
    expect(printed(error)).toContain(`Warning: ${ids.length} entries have no description`);
    expect(printed(error)).toContain(`Warning: ${ids.length} entries have no summary`);

    error.mockClear();
    editJson<PluginPack>(file, (pack) => {
      for (const item of pack.entries) {
        item.description = { en: 'Text.', de: 'Text.' };
        item.summary = { en: 'Short.', de: 'Kurz.' };
      }
      pack.entryTypes = namedTypesOf(pack.entries);
    });
    expect(await runCli(['plugin', 'build', plugin])).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });

  it('takes the texts of the compendium of a plugin before those of its pack.json', async () => {
    const plugin = copyOfMausritterThatNeedsADescription();
    const spear = 'mausritter:item:twig-spear';
    const summarize = (entries: Entry[], isSummarized: (id: string) => boolean) => {
      for (const item of entries) {
        item.summary = isSummarized(item.id) ? { en: 'Short.', de: 'Kurz.' } : undefined;
      }
    };
    editJson<PluginPack>(join(plugin, 'pack.json'), ({ entries }) => summarize(entries, () => true));
    editJson<ContentPack>(join(plugin, 'compendium/mausritter-sample/pack.json'), ({ entries }) =>
      summarize(entries, (id) => id !== spear),
    );

    expect(await runCli(['plugin', 'build', plugin])).toBe(0);
    expect(printed(error)).toContain(`Warning: 1 entry has no summary (${spear})`);
  });

  it('writes the report of a package', async () => {
    const output = join(temporaryFolder(), 'reports/sample.html');

    expect(await runCli(['inspect', contentPack, '--output', output])).toBe(0);

    expect(printed(log)).toMatch(/^content pack dnd-2024-sample 1\.0\.0: 5 entries/);
    expect(printed(log)).toContain(`Report: ${output}`);
    expect(readFileSync(output, 'utf8')).toContain('Ember Dart');
  });

  it('prints only the message of a failed command', async () => {
    expect(await runCli(['pack', 'validate', import.meta.dirname])).toBe(1);
    expect(printed(error)).toContain('is invalid');
    expect(printed(error)).not.toContain('Usage');
  });

  it('refuses an unknown target before it does anything', async () => {
    expect(await runCli(['upload', contentPack, '--target', 'staging'])).toBe(1);
    expect(printed(error)).toBe('Unknown target "staging", use local or production.');
  });
});
