import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';

import type { CharacterDraft, Choice, Entry } from '@lorewyrm/plugin-api';

import { createRuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { Providers } from '../test/render-app';
import { useFallenChoices } from './use-fallen-choices';

it('names an entry that only the server knows, and never by its id', async () => {
  const cedar: Entry = { id: 'demo:song:cedar', type: 'song', name: { en: 'Cedar' } };
  const pack = { entries: [] };
  const ruleEntries = createRuleEntries(pack, {
    byFilter: () => Promise.resolve([]),
    byIds: () => Promise.resolve([{ entry: cedar, isOpen: true, isInCompendium: true, replacedIds: [] }]),
  });
  const offered = [
    {
      key: 'demo:class:keeper#tunes',
      choice: { id: 'tunes', type: 'pick' as const, count: 1, from: { types: ['song'] } },
      step: { id: 'songs', kind: 'choices' as const, label: { en: 'Songs' } },
    },
  ];
  const fallen = { 'demo:class:keeper#tunes': { entries: [cedar.id] } };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Providers>
      <RuleEntriesContext value={ruleEntries}>{children}</RuleEntriesContext>
    </Providers>
  );

  const shown: string[][] = [];
  const useShown = () => {
    shown.push(useFallenChoices(offered, {}, true, fallen, useFindEntry(pack)).map(({ text }) => text));
  };

  renderHook(useShown, { wrapper });

  await waitFor(() => expect(shown.at(-1)).toEqual(['Cedar']));
  expect(shown.flat()).not.toContain(cedar.id);
});

it('names the option that granted the choice when it was answered', async () => {
  const pack = { entries: [{ id: 'demo:class:keeper', type: 'class', name: { en: 'Keeper' } }] };
  const step = { id: 'songs', kind: 'choices' as const, label: { en: 'Songs' } };
  const tune: Choice = { id: 'tune', type: 'pick', count: 1, options: [{ id: 'reel', label: { en: 'Reel' } }] };
  const granting = (id: string) => ({ id, label: { en: id }, grants: [{ type: 'choice' as const, choice: tune }] });
  const school: Choice = {
    id: 'school',
    type: 'pick',
    count: 1,
    options: [granting('Harbour'), granting('Hill'), { id: 'none', label: { en: 'None' } }],
  };
  const outer = { key: 'demo:class:keeper#school', choice: school, step };
  const inner = { key: 'demo:class:keeper#tune', choice: tune, step };
  const reel = { options: ['reel'] };
  type Shown = { offered: (typeof outer)[]; choices: CharacterDraft['choices']; fallen?: CharacterDraft['choices'] };
  const { result, rerender } = renderHook(
    ({ offered, choices, fallen }: Shown) => useFallenChoices(offered, choices, true, fallen, useFindEntry(pack)),
    {
      wrapper: Providers,
      initialProps: { offered: [outer, inner], choices: { [outer.key]: { options: ['Harbour'] } } } as Shown,
    },
  );
  await waitFor(() => expect(result.current).toEqual([]));
  rerender({ offered: [outer, inner], choices: { [outer.key]: { options: ['Hill'] }, [inner.key]: reel } });

  // The options of the former pick are still there until the plugin answers.
  const gone = { choices: { [outer.key]: { options: ['none'] } }, fallen: { [inner.key]: reel } };
  rerender({ offered: [outer, inner], ...gone });
  expect(result.current.map(({ text }) => text)).toEqual(['Reel (Keeper: Hill)']);
  rerender({ offered: [outer], ...gone });
  expect(result.current.map(({ text }) => text)).toEqual(['Reel (Keeper: Hill)']);
});
