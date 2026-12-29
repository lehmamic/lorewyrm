import { cpSync, existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { contentPack, entry, temporaryFolder, writePack } from '../test/fixtures.ts';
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

  it('gives the script a pack whose books have what they lack from the SRD of the plugin', () => {
    const plugin = pluginWith({ 'check-options': 'node check.js 0' });
    const light = entry('test:spell:light', { data: { level: 1 }, sources: [{ source: 'book' }] });
    const srd = writePack([entry('test:spell:light', { data: { level: 2, school: 'glow' } })]);
    cpSync(srd, join(plugin, 'compendium/invented'), { recursive: true });
    const pack = writePack([light], {
      manifest: { sources: [{ id: 'book', kind: 'book', name: { en: 'Invented Handbook' }, license: 'proprietary' }] },
    });
    const images = temporaryFolder();
    writeFileSync(join(images, 'light.png'), 'light');
    symlinkSync(images, join(pack, 'images'), 'junction');
    writeFileSync(
      join(plugin, 'check.js'),
      `import { readFileSync, writeFileSync } from 'node:fs';
      const folder = process.env.LOREWYRM_CONTENT_PACK;
      const { entries } = JSON.parse(readFileSync(folder + '/pack.json', 'utf8'));
      const image = readFileSync(folder + '/images/light.png', 'utf8');
      writeFileSync('seen.json', JSON.stringify({ folder, image, data: entries[0].data }));`,
    );

    expect(checkOptions(pack, plugin)).toBe(0);
    const seen = JSON.parse(readFileSync(join(plugin, 'seen.json'), 'utf8')) as { folder: string };
    expect(seen).toMatchObject({ image: 'light', data: { level: 1, school: 'glow' } });
    expect(existsSync(seen.folder)).toBe(false);
    expect(readFileSync(join(pack, 'images/light.png'), 'utf8')).toBe('light');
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
