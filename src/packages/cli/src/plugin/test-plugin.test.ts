import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { copyOfMausritter, editJson, temporaryFolder, writeSnapshot } from '../test/fixtures.ts';
import { testPlugin } from './test-plugin.ts';

type Cases = { name: string; expected?: unknown }[];

describe('testPlugin', () => {
  it('builds the plugin and counts the golden cases', async () => {
    await expect(testPlugin(copyOfMausritter())).resolves.toMatch(/^mausritter \S+: \d+ golden cases passed$/);
  });

  it('lists every failed case', async () => {
    const plugin = copyOfMausritter();
    editJson<Cases>(join(plugin, 'golden.json'), (cases) => {
      for (const testCase of cases.slice(0, 2)) {
        testCase.expected = { values: {} };
      }
    });

    const error = await testPlugin(plugin).then(
      () => '',
      (reason: Error) => reason.message,
    );

    expect(error.match(/^- mausritter \/ /gm)).toHaveLength(2);
  });

  it('migrates the snapshots of every release', async () => {
    const plugin = copyOfMausritter();
    writeSnapshot(plugin, '0.2.0', 'pip');
    writeSnapshot(plugin, '0.3.0', 'pip');
    writeSnapshot(plugin, '0.3.0', 'hazel');

    await expect(testPlugin(plugin)).resolves.toMatch(
      /: \d+ golden cases passed, 3 characters of 2 releases migrated$/,
    );
  });

  it('migrates the snapshots to a prerelease in another output folder', async () => {
    const plugin = copyOfMausritter();
    const output = temporaryFolder();
    writeSnapshot(plugin, '0.2.0', 'pip');

    await expect(testPlugin(plugin, { prerelease: 'dev.1', output })).resolves.toMatch(
      /^mausritter \d+\.\d+\.\d+-dev\.1: \d+ golden cases passed, 1 characters of 1 releases migrated$/,
    );
    expect(existsSync(join(plugin, 'dist'))).toBe(false);
  });

  it('lists failed cases and failed snapshots together', async () => {
    const plugin = copyOfMausritter();
    editJson<Cases>(join(plugin, 'golden.json'), (cases) => {
      cases[0]!.expected = { values: {} };
    });
    writeSnapshot(plugin, '0.3.0', 'no-body', { entries: [] });
    writeSnapshot(plugin, '0.3.0', 'half-strength', { values: { str: 9.5 } });

    const error = await testPlugin(plugin).then(
      () => '',
      (reason: Error) => reason.message,
    );

    expect(error).toContain('- mausritter / mouse with a full pack is encumbered: ');
    expect(error).toContain('- mausritter / 0.3.0/no-body: validateStep create/body: missing-body');
    expect(error).toContain(
      '- mausritter / 0.3.0/half-strength: the snapshot does not match the schema CharacterDraft: /values/str must be integer',
    );
  });
});
