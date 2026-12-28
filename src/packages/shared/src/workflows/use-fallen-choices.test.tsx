import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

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
