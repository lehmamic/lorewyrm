import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { copyOfMausritter, editJson } from '../test/fixtures.ts';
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
});
