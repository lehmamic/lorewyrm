import { useState } from 'react';

import { type FindEntry, fixedOptions } from '@lorewyrm/plugin-api';

import { sourceOf } from '../features/chosen-lists';
import type { OfferedChoice } from '../features/offered-choices';
import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import type { WorkflowDraftState } from './workflow-draft';

type Asked = OfferedChoice & { source: ReturnType<typeof sourceOf> };

export type FallenChoice = { key: string; stepId: string; text: string };

// Remembers what the steps ask, a choice that fell away is not offered anymore and still has to be named.
export function useFallenChoices(
  offered: readonly OfferedChoice[],
  isLoaded: boolean,
  fallen: WorkflowDraftState['fallen'],
  find: FindEntry,
): FallenChoice[] {
  const localize = useLocalize();
  const measures = useMeasures();
  const [asked, setAsked] = useState<ReadonlyMap<string, Asked>>(new Map());

  const unknown = isLoaded ? offered.filter(({ key, step }) => asked.get(key)?.step.id !== step.id) : [];
  if (unknown.length > 0) {
    setAsked(
      new Map([...asked, ...unknown.map((open) => [open.key, { ...open, source: sourceOf(open, offered) }] as const)]),
    );
  }

  return Object.entries(fallen ?? {}).flatMap(([key, selection]) => {
    const known = asked.get(key);
    if (known?.step.kind !== 'choices') {
      return [];
    }
    const picked = fixedOptions(known.choice)
      .filter(({ id }) => selection.options?.includes(id))
      .map(({ id, label }) => (label ? measures.text(localize(label)) : id));
    const entries = (selection.entries ?? []).map((id) => {
      const entry = find(id);
      return entry ? localize(entry.name) : id;
    });
    const names = [...picked, ...entries].join(', ');
    const entry = known.source && find(known.source.entryId);
    const option = known.source?.option && localize(known.source.option);
    const source = entry && [localize(entry.name), option].filter(Boolean).join(': ');
    return names ? [{ key, stepId: known.step.id, text: source ? `${names} (${source})` : names }] : [];
  });
}
