import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import type { EntryView } from '@lorewyrm/plugin-api';

import { isSameFact } from './entry-fact';
import { EntryType } from './entry-type';
import { EntryValueFormat } from './read-entry-view';

type NamedFact = { names: readonly string[]; isTermList: boolean };

const lowered = (text: string) => text.trim().toLowerCase();

// Why: the text of an entry can be in another language than its reader, so every name of a fact counts.
function namedFactsOf(view: EntryView): NamedFact[] {
  return (view.facts ?? []).map(({ label, format }) => ({
    names: Object.values(label).flatMap((name) => (name ? [lowered(name)] : [])),
    isTermList: format === EntryValueFormat.Flags,
  }));
}

function isTermListIn(facts: readonly NamedFact[], label: string): boolean {
  const name = lowered(label);
  const found =
    facts.find(({ names }) => names.includes(name)) ??
    facts.find(({ names }) => names.some((known) => isSameFact(known, name)));
  return found?.isTermList ?? false;
}

export type MarkTermLists = <Fact extends { readonly label: string }>(
  type: string,
  view: EntryView | null | undefined,
  facts: readonly Fact[],
) => (Fact & { isTermList?: boolean })[];

// A text or a facet names a fact only by its label. The view of the type says which of them are lists of terms.
export function useMarkTermLists(): MarkTermLists {
  const { t } = useLingui();

  return useCallback(
    (type, view, facts) => {
      const components = { names: [lowered(t`Components`), 'components'], isTermList: true };
      const known = view ? namedFactsOf(view) : type === EntryType.Spell ? [components] : [];
      return facts.map((fact) => (isTermListIn(known, fact.label) ? { ...fact, isTermList: true } : fact));
    },
    [t],
  );
}
