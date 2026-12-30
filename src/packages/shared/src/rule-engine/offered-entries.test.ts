import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  type Entry,
  type EntryId,
  matchesFilter,
  type OfferedEntries,
  type PluginPack,
  type StepOptions,
  type StepRequest,
} from '@lorewyrm/plugin-api';
import { repositoryRoot, scriptBundle } from '@lorewyrm/plugin-api/testing/repository';

import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { askWithOfferedEntries } from './offered-entries';
import { createRuleEntries } from './rule-entries/create-rule-entries';
import type { RuleEntry } from './rule-entries/rule-entry';

type OfferCase = {
  name: string;
  offeredEntries: boolean;
  workflow: string;
  step: string;
  answer: StepOptions;
  asked: OfferedEntries[];
};

type OfferCases = {
  systemId: string;
  openBook: string;
  pack: PluginPack;
  stored: { id: EntryId; book: string; tags: string[] }[];
  cases: OfferCase[];
};

const { systemId, openBook, pack, stored, cases } = JSON.parse(
  readFileSync(join(repositoryRoot, 'src/packages/plugin-api/fixtures/offered-entries-cases.json'), 'utf8'),
) as OfferCases;

const replacedIds = new Map(
  pack.entries.flatMap(({ id, replaces = [] }) => replaces.map((former) => [former, id] as const)),
);

const compendium = stored.map<RuleEntry>(({ id, book, tags }) => ({
  entry: { id, type: id.split(':')[1]!, name: { en: id }, tags },
  isOpen: book === openBook,
  isInCompendium: true,
}));

function setUp({ offeredEntries, workflow, step, answer }: Omit<OfferCase, 'name' | 'asked'>) {
  const { manifest } = scriptBundle(systemId, '');
  const byFilter = vi.fn((filter: Parameters<typeof matchesFilter>[1]) =>
    Promise.resolve(compendium.filter(({ entry, isOpen }) => isOpen && matchesFilter(entry, filter))),
  );
  const byIds = (ids: readonly string[]) => Promise.resolve(compendium.filter(({ entry }) => ids.includes(entry.id)));
  const request: StepRequest = {
    workflow,
    step,
    character: { systemId, values: {}, choices: {}, entries: [{ id: 'fog-market:stall:lantern-stall' }] },
  };
  const ask = vi.fn((_: StepRequest) => Promise.resolve(answer));
  return {
    bundle: { manifest: { ...manifest, offeredEntries }, script: '', pack },
    entries: createRuleEntries(pack, { byFilter, byIds }, replacedIds),
    request,
    ask,
    byFilter,
  };
}

describe('askWithOfferedEntries', () => {
  it.each(cases)('offers $name', async ({ asked, ...offerCase }) => {
    const { bundle, entries, request, ask, byFilter } = setUp(offerCase);

    const result = await askWithOfferedEntries(bundle, request, entries, ask);

    expect(ask.mock.calls.map(([sent]) => sent)).toEqual(asked.map((offered) => ({ ...request, offered })));
    expect(result).toEqual(
      asked.length === 0 ? null : { request: { ...request, offered: asked.at(-1) }, options: offerCase.answer },
    );
    if (!offerCase.offeredEntries) {
      expect(byFilter).not.toHaveBeenCalled();
    }
  });

  it('offers the entries of the plugin without a source', async () => {
    const { bundle, request, ask } = setUp({ offeredEntries: true, workflow: 'visit', step: 'look', answer: {} });

    const result = await askWithOfferedEntries(bundle, request, undefined, ask);

    expect(result?.request.offered).toEqual({
      'fog-market:stall:lantern-stall#goods': [
        'fog-market:ware:amber',
        'fog-market:ware:bell',
        'fog-market:ware:net',
        'fog-market:ware:rusty-bell',
      ],
    });
  });
});

describe('the locks of a plugin that asks for the offered entries', () => {
  it('reach an entry of a content pack', async () => {
    const { entries: added } = JSON.parse(
      readFileSync(join(repositoryRoot, 'tooling/verify/fixtures/content-packs/reed-ferry-almanac/pack.json'), 'utf8'),
    ) as { entries: Entry[] };
    const bundle = testBundle('reed-ferry');
    const host = createTestPluginHost([bundle]);
    const almanac = added.map<RuleEntry>((entry) => ({ entry, isOpen: true, isInCompendium: true }));
    const entries = createRuleEntries(bundle.pack, {
      byFilter: (filter) => Promise.resolve(almanac.filter(({ entry }) => matchesFilter(entry, filter))),
      byIds: (ids) => Promise.resolve(almanac.filter(({ entry }) => ids.includes(entry.id))),
    });
    const key = 'reed-ferry:crew:pole#tongues';
    const character = (reach: number) => ({
      systemId: 'reed-ferry',
      level: 1,
      values: { reach },
      choices: { [key]: { entries: ['reed-ferry:tongue:tide-drumming' as const] } },
      entries: [{ id: 'reed-ferry:crew:pole' as const }],
    });
    const ask = (reach: number) =>
      host.validateStep(
        'reed-ferry',
        { workflow: 'create', step: 'tongues', character: character(reach) },
        { entries },
      );

    expect((await ask(1)).map(({ message }) => message)).toEqual(['This tongue needs a reach of 3.']);
    expect(await ask(3)).toEqual([]);
  });
});
