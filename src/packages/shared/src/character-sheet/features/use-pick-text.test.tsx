import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { ChosenList } from '../../features/chosen-lists';
import { createRuleEntries, type RuleEntryLoader } from '../../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../../rule-engine/rule-entries/rule-entries-context';
import { Providers } from '../../test/render-app';
import { testBundleWithPackEntries } from '../../test/test-plugin-host';
import { ChoiceChangesProvider } from '../choice-changes-context';
import { usePickText } from './use-pick-text';

const pick = { id: 'x:tool:rope', key: 'x:calling:one#drills' };
const sources = [pick.id, 'x:calling:one', 'x:feature:hands'];
const choices = { [pick.key]: { entries: [pick.id] } };
const list: ChosenList = {
  id: pick.key,
  list: null,
  featureId: 'x:feature:hands',
  members: [
    {
      key: pick.key,
      step: { id: 'drills', kind: 'choices', label: { en: 'Drills' } },
      choice: { id: 'drills', type: 'pick', count: 1 },
    },
  ],
  changing: [],
  isGap: false,
  occasions: [],
};
const states = { [pick.key]: { options: { [pick.id]: { description: 'Holds two.' } } } };

function renderText({ locked, pending }: { locked?: string; pending?: string }) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const loader: RuleEntryLoader = {
    byFilter: () => Promise.resolve([]),
    byIds: async (ids) => {
      await (ids.includes(pending ?? '') ? held : undefined);
      return ids.map((id) => ({
        entry: { id, type: id.split(':')[1]!, name: { en: id } },
        isOpen: id !== locked,
        isInCompendium: true,
      }));
    },
  };
  const entries = createRuleEntries({ ...testBundleWithPackEntries('cinder-watch').pack, entries: [] }, loader);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Providers>
      <RuleEntriesContext value={entries}>
        <ChoiceChangesProvider value={{ lists: [list], changeable: [], change: () => {}, states }}>
          {children}
        </ChoiceChangesProvider>
      </RuleEntriesContext>
    </Providers>
  );
  const hook = renderHook(() => usePickText(list, choices), { wrapper });
  return { ...hook, entries, release: () => act(async () => release()) };
}

describe('the text of a chosen entry', () => {
  it('appears once every book behind it is known to be open', async () => {
    const { result, release } = renderText({ pending: pick.id });

    await waitFor(() => expect(result.current).toBeDefined());
    expect(result.current(pick)).toBeNull();
    await release();
    await waitFor(() => expect(result.current(pick)).toBe('Holds two.'));
  });

  it.each(sources)('stays away when the book of %s is closed', async (locked) => {
    const { result, entries, rerender } = renderText({ locked });

    await waitFor(() => expect(sources.every(entries.isLoaded)).toBe(true));
    rerender();
    expect(result.current(pick)).toBeNull();
  });
});
