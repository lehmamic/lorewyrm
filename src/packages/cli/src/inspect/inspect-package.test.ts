import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  contentPack,
  copyOfMausritter,
  copyOfMausritterThatNeedsADescription,
  daggerheart,
  editJson,
  entry,
  temporaryFolder,
  writePack,
} from '../test/fixtures.ts';
import { inspectPackage } from './inspect-package.ts';
import { describeFunctions } from './plugin-functions.ts';
import { readPackage } from './read-package.ts';

async function reportOf(path: string, options = {}) {
  const output = join(temporaryFolder(), 'report.html');
  const summary = await inspectPackage(path, { ...options, output });
  return { summary, report: readFileSync(output, 'utf8') };
}

describe('inspectPackage', () => {
  it('shows names and ids, but no descriptions, and warns about a book', async () => {
    const { summary, report } = await reportOf(contentPack);

    expect(report).toContain('dnd-2024:spell:ember-dart');
    expect(report).toContain('Glutpfeil');
    expect(report).toContain('sample-book p. 12');
    expect(report).toContain('Sample Reference Document (srd), Sample Handbook (book, cover sample-handbook.png)');
    expect(report).not.toContain('You hurl a mote of fire');
    expect(report).toContain('This report holds content of a book.');
    expect(summary).toContain('Warning: the report holds content of a book.');
  });

  it('warns about a book in another package of the report', async () => {
    const free = writePack([entry('test:spell:light')]);
    const book = writePack([entry('test:spell:dark')], {
      manifest: { sources: [{ id: 'free', kind: 'book', name: { en: 'Invented' }, license: 'proprietary' }] },
    });

    for (const [options, isWarned] of [
      [{}, false],
      [{ with: [free], compare: free }, false],
      [{ with: [book] }, true],
      [{ compare: book }, true],
    ] as const) {
      const { summary, report } = await reportOf(free, options);
      expect(summary.includes('holds content of a book')).toBe(isWarned);
      expect(report.includes('This report holds content of a book.')).toBe(isWarned);
    }
  });

  it('is only sure about references when the plugin of the system is known', async () => {
    const pack = writePack(
      [
        entry('mausritter:class:mage', {
          grants: [{ type: 'entry', entry: 'mausritter:feature:gone' }],
          choices: [{ id: 'path', type: 'pick', count: 1, from: { types: ['path'] } }],
        }),
      ],
      { manifest: { system: 'mausritter' } },
    );
    const relations = (report: string) => /<section id="relations"[^]*?<\/section>/.exec(report)![0];

    for (const other of [[], [writePack([])], [daggerheart]]) {
      const { summary, report } = await reportOf(pack, { with: other });
      expect(summary).toMatch(/Gaps: none\nHints: .*1 × unknown reference, 1 × choice without entries/);
      expect(report).toContain('The rule plugin was not given with --with');
      expect(relations(report)).not.toContain('is-error');
    }
    const { summary, report } = await reportOf(pack, { with: [copyOfMausritter()] });
    expect(summary).toContain('Gaps: 1 × unknown reference, 1 × choice without entries');
    expect(report).not.toContain('The rule plugin was not given with --with');
    expect(relations(report)).toContain('is-error');
  });

  it('does not call a reference complete while a name may only be a choice', async () => {
    const pack = writePack([
      entry('test:feature:spark'),
      entry('test:class:mage', {
        progression: {
          track: 'level',
          steps: [{ at: 3, choices: [{ id: 'path', type: 'pick', count: 1, from: { types: ['feature'] } }] }],
        },
      }),
    ]);
    const reference = join(temporaryFolder(), 'names.json');
    writeFileSync(reference, '{ "features": ["mage/3/Lost"] }');

    const { summary, report } = await reportOf(pack, { reference });

    expect(summary).toContain('Reference features: 0 of 1 found, 0 missing, 1 as a choice, to check');
    expect(report).toContain('1 as a choice, to check');
    expect(report).not.toContain('>complete<');
  });

  it('escapes every value of the package', async () => {
    const attack = '<script>alert(1)</script>"\'';
    const { report } = await reportOf(writePack([entry('test:spell:light', { name: { en: attack, de: attack } })]));

    expect(report).not.toContain('<script>alert');
    expect(report).toContain('&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#39;');
  });

  it('loads nothing and allows only its own style and script', async () => {
    const { report } = await reportOf(contentPack);
    const policy = /Content-Security-Policy" content="([^"]+)"/.exec(report)![1]!.replaceAll('&#39;', "'");

    for (const [tag, directive] of [
      ['style', 'style-src'],
      ['script', 'script-src'],
    ]) {
      const [, content] = new RegExp(`<${tag}>([^]*?)</${tag}>`).exec(report)!;
      expect(policy).toContain(`${directive} 'sha256-${createHash('sha256').update(content!).digest('base64')}'`);
    }
    expect(policy).toContain("default-src 'none'");
    expect(report).not.toMatch(/(src|href)="(https?:)?\/\/|url\(|@import/);
    expect(report).toContain('prefers-color-scheme: light');
  });

  it('shows the relations, the reference and the comparison', async () => {
    const mage = entry('test:class:mage', {
      progression: { track: 'level', steps: [{ at: 2, grants: [{ type: 'entry', entry: 'test:feature:spark' }] }] },
    });
    const spells = [entry('test:spell:light', { data: { classes: ['mage'] } })];
    const pack = writePack([mage, entry('test:feature:spark'), ...spells]);
    const reference = join(temporaryFolder(), 'names.json');
    writeFileSync(reference, '{ "spells": ["light", "lost"] }');

    const { summary, report } = await reportOf(pack, { reference, compare: writePack([mage]), with: [writePack([])] });

    expect(report).toContain('id="relations"');
    expect(report).toContain('1 spell');
    expect(summary).toContain('Reference spells: 1 of 2 found, 1 missing, 0 additional');
    expect(summary).toContain('Compared with invented 1.0.0: 2 new, 0 removed, 0 changed, 1 unchanged');
  });

  it('writes into a temporary folder by default', async () => {
    const summary = await inspectPackage(writePack([entry('test:spell:light')]));
    const file = /^Report: (.+)$/m.exec(summary)![1]!;

    expect(file).toMatch(/lorewyrm-report-.+invented-1\.0\.0\.html$/);
    expect(readFileSync(file, 'utf8')).toMatch(/^<!doctype html>/);
    rmSync(dirname(file), { recursive: true });
  });
});

describe('describeFunctions', () => {
  it('lists the operations with their cases and the parts of the plugin', async () => {
    const functions = describeFunctions((await readPackage(copyOfMausritter(), { withCode: true })).plugin!);

    expect(functions.hasRun).toBe(true);
    expect(functions.operations.map(({ operation }) => operation)).toEqual(
      expect.arrayContaining(['deriveStats', 'resolveRoll']),
    );
    expect(functions.operations.flatMap(({ cases }) => cases).every(({ passed }) => passed)).toBe(true);
    expect(functions.workflows.length).toBeGreaterThan(0);
    expect(functions.values.map(({ key }) => key)).toContain('str');
  });

  it('gives golden cases the description of a compendium entry', async () => {
    const plugin = copyOfMausritterThatNeedsADescription();

    const functions = describeFunctions((await readPackage(plugin, { withCode: true })).plugin!);

    expect(functions.operations.flatMap(({ cases }) => cases).filter(({ passed }) => !passed)).toEqual([]);
  });

  it('names the place of a sheet section in the header', async () => {
    const plugin = copyOfMausritter();
    let placed = '';
    editJson<{ sheet: { header?: unknown; sections: { id: string; tab?: string }[] } }>(
      join(plugin, 'pack.json'),
      ({ sheet }) => {
        placed = sheet.sections.find(({ tab }) => tab === undefined)!.id;
        sheet.header = { core: [placed] };
      },
    );

    const { report } = await reportOf(plugin);
    const functions = describeFunctions((await readPackage(plugin, { withCode: true })).plugin!);
    const sections = functions.tabs.flatMap((tab) => tab.sections);

    expect(sections.filter(({ headerPlace }) => headerPlace !== undefined)).toMatchObject([{ headerPlace: 'core' }]);
    expect(report).toContain('(header: core)');
  });

  it('names a sheet section that only the layout of the header places', async () => {
    const plugin = copyOfMausritter();
    let onlyInLayout = '';
    let withPlace = '';
    editJson<{ sheet: { header?: unknown; sections: { id: string; tab?: string }[] } }>(
      join(plugin, 'pack.json'),
      ({ sheet }) => {
        [onlyInLayout, withPlace] = sheet.sections.filter(({ tab }) => tab === undefined).map(({ id }) => id) as [
          string,
          string,
        ];
        sheet.header = {
          identity: withPlace,
          layout: { rows: [{ columns: [{ id: 'all', blocks: [{ section: onlyInLayout }, { section: withPlace }] }] }] },
        };
      },
    );

    const functions = describeFunctions((await readPackage(plugin, { withCode: true })).plugin!);
    const sections = functions.tabs.flatMap((tab) => tab.sections);

    expect(sections.map(({ headerPlace }) => headerPlace).filter(Boolean)).toEqual(['layout', 'identity']);
  });

  it('says which section shows only beside the steps of a workflow', async () => {
    const plugin = copyOfMausritter();
    let beside = '';
    editJson<{ sheet: { sections: { id: string; area?: string; tab?: string; label: { en: string } }[] } }>(
      join(plugin, 'pack.json'),
      ({ sheet }) => {
        const section = sheet.sections.find(({ tab }) => tab === undefined)!;
        section.area = 'preview';
        beside = section.label.en;
      },
    );

    const { tabs } = describeFunctions((await readPackage(plugin, { withCode: true })).plugin!);
    const placesOf = tabs.filter(({ sections }) => sections.some(({ label }) => label === beside));

    expect(placesOf.map(({ label }) => label)).toEqual(['Only beside the steps of a workflow']);
  });

  it('says where a failed case differs', async () => {
    const plugin = copyOfMausritter();
    editJson<{ expected?: unknown }[]>(join(plugin, 'golden.json'), (cases) => {
      cases[0]!.expected = { values: {} };
    });

    const { summary } = await reportOf(plugin);
    const functions = describeFunctions((await readPackage(plugin, { withCode: true })).plugin!);
    const [failed] = functions.operations.flatMap(({ cases }) => cases).filter(({ passed }) => !passed);

    expect(summary).toMatch(/Golden cases: \d+, 1 failed/);
    expect(failed!.problem).toMatch(/^\S+: expected .+, got /);
  });

  it('shows a plugin of another system without knowing it', async () => {
    const { report } = await reportOf(daggerheart);

    expect(report).toContain('id="functions"');
    expect(report).not.toContain('is unknown');
  });
});
