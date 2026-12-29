import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { runCompareLinks } from './compare-links.ts';

const root = mkdtempSync(join(tmpdir(), 'compare-links-'));
const texts = join(root, 'texts');
const pack = join(root, 'pack.json');

const foreign = join(root, 'foreign');

mkdirSync(texts);
mkdirSync(foreign);
writeFileSync(
  pack,
  JSON.stringify({
    entries: [
      { id: 'demo:rule:port', type: 'rule', name: { en: 'Port', de: 'Hafenstadt' } },
      {
        id: 'demo:rule:knot',
        type: 'rule',
        name: { en: 'Rope Knot' },
        wordForms: { en: ['Port Lantern', 'Knotwork'] },
        listForms: { en: ['Knot'] },
      },
    ],
  }),
);
writeFileSync(join(texts, 'article.md'), '# Knotwork\n\nThe Port Lantern shows `Knotwork` and a Knot.\n');
writeFileSync(join(texts, 'moved.md'), 'Knotwork is a Rope Knot.\n');
writeFileSync(
  join(texts, 'notes.json'),
  JSON.stringify({ id: 'Knotwork', wordForms: ['Knotwork'], notes: { en: 'Knotwork, then Knotwork.', de: 'Port' } }),
);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('compare-links', () => {
  it('lists the links that word forms bring, take, move and change, outside headings and code', async () => {
    await expect(runCompareLinks(['--locale', 'en', pack, texts])).resolves.toBe(
      [
        '3 texts, 2 links without word forms, 3 with them',
        'new 2, gone 1, moved 1, changed 0',
        '',
        'New:',
        '  1x "Knotwork" demo:rule:knot (notes.json)',
        '  1x "Port Lantern" demo:rule:knot (article.md)',
        '',
        'Gone:',
        '  1x "Port" demo:rule:port (article.md)',
        '',
        'Moved:',
        '  1x "Rope Knot" -> "Knotwork" demo:rule:knot (moved.md)',
      ].join('\n'),
    );
  });

  it('lists the links that names of the other languages bring', async () => {
    writeFileSync(join(foreign, 'log.md'), 'Die Hafenstadt has a Knotwork.\n');

    await expect(runCompareLinks(['--locale', 'en', '--compare', 'languages', pack, foreign])).resolves.toBe(
      [
        '1 texts, 1 links without other languages, 2 with them',
        'new 1, gone 0, moved 0, changed 0',
        '',
        'New:',
        '  1x "Hafenstadt" demo:rule:port (log.md)',
      ].join('\n'),
    );
  });

  it('prints only the counts when quiet', async () => {
    await expect(runCompareLinks(['--locale', 'en', '--quiet', pack, texts])).resolves.toBe(
      '3 texts, 2 links without word forms, 3 with them\nnew 2, gone 1, moved 1, changed 0',
    );
  });

  it('asks for a locale, a pack and a folder', async () => {
    await expect(runCompareLinks([pack, texts])).rejects.toThrow('Usage:');
    await expect(runCompareLinks(['--locale', 'en', '--compare', 'all', pack, texts])).rejects.toThrow('Usage:');
  });
});
