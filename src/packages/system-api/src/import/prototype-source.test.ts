import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { readPrototype, toAppearanceColor, toRhythm } from '../../../../../tooling/import/prototype-source.ts';

const seed = join(import.meta.dirname, '../../../../../seed/prototype');
const [campaign] = readPrototype(seed, ['camp:wiederkehr']).campaigns;
const article = (key: string) => campaign!.articles.find((candidate) => candidate.key === key)!;

describe('readPrototype', () => {
  it('maps the campaign', () => {
    expect(campaign).toMatchObject({
      ruleSystemId: 'dnd-2024',
      world: { name: 'Thalmere', isOfficial: false, color: 'TEAL' },
      draft: {
        kind: 'CAMPAIGN',
        name: 'The Dimming Lamps',
        startLevel: 1,
        party: { name: 'The Wicks', plannedPlayers: ['Finn', 'Lea'] },
        color: 'AMBER',
      },
    });
  });

  it('applies overrides and leaves deleted documents out', () => {
    const quest = article('doc:arc-01-fog/phase-01/quest-wicks');

    expect(quest).toMatchObject({ name: 'The missing wicks', category: 'PLOT', order: 1 });
    expect(quest.content).toBe(
      'The trail leads to the [wax cellar](place-cellar.md).\n\n## Offen\n\n- [ ] Who pays the thief?\n- [x] Name the cellar',
    );
    expect(article('doc:arc-01-fog/phase-01/note-old')).toBeUndefined();
  });

  it('takes the category from the type and the parent from the arc', () => {
    expect(article('doc:kampagne')).toMatchObject({ category: 'GENERAL', parentKey: null });
    expect(article('doc:arc-01-fog/01-plot')).toMatchObject({ category: 'PLOT', parentKey: null });
    expect(article('doc:arc-01-fog/phase-01/place-cellar')).toMatchObject({
      category: 'SETTLEMENT',
      parentKey: 'doc:arc-01-fog/01-plot',
    });
    expect(article('doc:log-1')).toMatchObject({ category: 'SESSION_REPORT', parentKey: null });
  });

  it('skips scenes and moves their children up', () => {
    expect(article('doc:scene-fog')).toBeUndefined();
    expect(article('doc:tracks').parentKey).toBe('doc:arc-01-fog/phase-01/quest-wicks');
    expect(campaign!.skipped).toEqual([
      '1 of the type "scene" (not supported yet)',
      '"phase" of 1 NPCs',
      '"relationIds" of 1 NPCs',
    ]);
  });

  it('gives the imported documents only to their campaign', () => {
    const [other] = readPrototype(seed, ['camp:kornkammer']).campaigns;

    expect(other).toMatchObject({ ruleSystemId: 'mausritter', world: null, draft: { kind: 'ONE_SHOT' } });
    expect(other!.articles.map((entry) => entry.key)).toEqual(['doc:heist']);
  });

  it('names the known campaigns when one is missing', () => {
    expect(() => readPrototype(seed, ['camp:nope'])).toThrow('camp:wiederkehr, camp:kornkammer');
  });
});

describe('open points', () => {
  const body = 'Intro\n\n## Offene Punkte\n\n- [ ] Old point\n\n#### Detail\n\n### Later\n\nEnd';

  function contentWith(open?: { text: string; done: boolean }[]) {
    const folder = mkdtempSync(join(tmpdir(), 'prototype-source-'));
    try {
      mkdirSync(join(folder, 'data'));
      mkdirSync(join(folder, 'workspace'));
      const doc = { id: 'doc:a', kind: 'doc', type: 'note', name: { de: 'A' }, md: { de: body } };
      writeFileSync(join(folder, 'data', 'campaign.json'), JSON.stringify({ docs: [doc] }));
      writeFileSync(
        join(folder, 'workspace', 'state.json'),
        JSON.stringify({
          campaigns: [{ id: 'camp:wiederkehr', name: 'C', kind: 'campaign' }],
          overrides: { 'doc:a': { fields: { open } } },
        }),
      );
      return readPrototype(folder, ['camp:wiederkehr']).campaigns[0]!.articles[0]!.content;
    } finally {
      rmSync(folder, { recursive: true });
    }
  }

  it('replaces the old section of the text after a point was ticked', () => {
    expect(contentWith([{ text: 'Old point', done: true }])).toBe(
      'Intro\n\n### Later\n\nEnd\n\n## Offen\n\n- [x] Old point',
    );
  });

  it('removes the old section when no point is left', () => {
    expect(contentWith([])).toBe('Intro\n\n### Later\n\nEnd');
  });

  it('leaves the text alone without a list', () => {
    expect(contentWith()).toBe(body);
  });
});

describe('toRhythm', () => {
  it.each([
    [null, 'BY_ARRANGEMENT', []],
    [{ type: 'weekly', weekday: 3, time: '9:30' } as const, 'WEEKLY', [['WEDNESDAY', '09:30:00', []]]],
    [{ type: 'monthly', nth: 5, weekday: 0 } as const, 'MONTHLY', [['SUNDAY', '19:00:00', ['LAST']]]],
    [
      { type: 'monthly', nths: [1, 2], weekdays: [5, 6], time: '14:00' } as const,
      'MONTHLY',
      [
        ['FRIDAY', '14:00:00', ['FIRST', 'SECOND']],
        ['SATURDAY', '14:00:00', ['FIRST', 'SECOND']],
      ],
    ],
    [
      { type: 'monthly', slots: [{ weekday: 1, time: '18:00', nths: [4] }] } as const,
      'MONTHLY',
      [['MONDAY', '18:00:00', ['FOURTH']]],
    ],
  ])('maps %o', (series, kind, slots) => {
    const rhythm = toRhythm(series as Parameters<typeof toRhythm>[0]);

    expect(rhythm.kind).toBe(kind);
    expect(rhythm.slots.map((slot) => [slot.day, slot.time, slot.weeks])).toEqual(slots);
  });
});

describe('toAppearanceColor', () => {
  it.each([
    [undefined, 'INDIGO'],
    [358, 'RED'],
    [95, 'AMBER'],
    [220, 'INDIGO'],
    [265, 'VIOLET'],
  ])('maps the hue %s to %s', (hue, color) => {
    expect(toAppearanceColor(hue)).toBe(color);
  });
});
