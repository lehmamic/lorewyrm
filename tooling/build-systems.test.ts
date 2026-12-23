import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { repositoryRuleProblems } from './build-systems.ts';

const root = mkdtempSync(join(tmpdir(), 'build-systems-'));

afterEach(() => rmSync(root, { recursive: true, force: true }));

function plugin(folder: string, packageName?: string): string {
  const directory = join(root, folder);
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'manifest.json'), '{ "id": "mausritter" }');
  if (packageName) {
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: packageName }));
  }
  return directory;
}

describe('the rules for plugins of this repository', () => {
  it('accepts a folder and a package named after the plugin', () => {
    expect(repositoryRuleProblems(plugin('mausritter'))).toEqual([]);
    expect(repositoryRuleProblems(plugin('mausritter', '@lorewyrm/system-mausritter'))).toEqual([]);
  });

  it('names a wrong folder and a wrong package', () => {
    expect(repositoryRuleProblems(plugin('mice', '@lorewyrm/mice'))).toEqual([
      expect.stringContaining('the folder must be named after the plugin id mausritter'),
      expect.stringContaining('the package must be named @lorewyrm/system-mausritter'),
    ]);
  });
});
