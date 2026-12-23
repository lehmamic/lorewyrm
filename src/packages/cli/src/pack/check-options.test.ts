import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { contentPack, temporaryFolder } from '../test/fixtures.ts';
import { checkOptions } from './check-options.ts';

function pluginWith(scripts: Record<string, string>): string {
  const plugin = temporaryFolder();
  writeFileSync(join(plugin, 'package.json'), JSON.stringify({ type: 'module', scripts }));
  writeFileSync(
    join(plugin, 'check.js'),
    `import { writeFileSync } from 'node:fs';
    writeFileSync('pack.txt', process.env.LOREWYRM_CONTENT_PACK);
    process.exit(Number(process.argv[2]));`,
  );
  return plugin;
}

describe('checkOptions', () => {
  it.each([0, 3])('gives the script the pack and passes on the exit code %i', (code) => {
    const plugin = pluginWith({ 'check-options': `node check.js ${code}` });

    expect(checkOptions(contentPack, plugin)).toBe(code);
    expect(readFileSync(join(plugin, 'pack.txt'), 'utf8')).toBe(contentPack);
  });

  it('explains a missing script', () => {
    expect(() => checkOptions(contentPack, pluginWith({}))).toThrow('has no script "check-options"');
  });

  it('runs nothing for an invalid pack', () => {
    const plugin = pluginWith({ 'check-options': 'node check.js 0' });

    expect(() => checkOptions(plugin, plugin)).toThrow('is invalid');
    expect(existsSync(join(plugin, 'pack.txt'))).toBe(false);
  });
});
