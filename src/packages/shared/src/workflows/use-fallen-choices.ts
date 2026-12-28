import { useState } from 'react';

import { type CharacterDraft, type FindEntry, fixedOptions } from '@lorewyrm/plugin-api';

import { sourceOf } from '../features/chosen-lists';
import type { OfferedChoice } from '../features/offered-choices';
import { useMeasures } from '../measures/use-measures';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useLocalize } from '../rule-engine/use-localize';
import type { WorkflowDraftState } from './workflow-draft';

type Asked = OfferedChoice & { source: ReturnType<typeof sourceOf> };

export type FallenChoice = { key: string; stepId: string; text: string };

// A choice that fell away is no longer offered, its name comes from what was asked before.
export function useFallenChoices(
  offered: readonly OfferedChoice[],
  selections: CharacterDraft['choices'],
  isLoaded: boolean,
  fallen: WorkflowDraftState['fallen'],
  find: FindEntry,
): FallenChoice[] {
  const localize = useLocalize();
  const measures = useMeasures();
  const [asked, setAsked] = useState<ReadonlyMap<string, Asked>>(new Map());

  // Nothing on the character names these entries anymore, so nothing else loads them.
  useLoadRuleEntries(Object.values(fallen ?? {}).flatMap(({ entries = [] }) => entries));

  // The options of a choice that is not answered can be those of a former pick, so its source waits for the answer.
  const isUnknown = ({ key, step, source }: Asked) => {
    const known = asked.get(key);
    return known?.step.id !== step.id || (key in selections && JSON.stringify(known.source) !== JSON.stringify(source));
  };
  const unknown = isLoaded
    ? offered.map((open) => ({ ...open, source: sourceOf(open, offered, selections) })).filter(isUnknown)
    : [];
  if (unknown.length > 0) {
    setAsked(new Map([...asked, ...unknown.map((open) => [open.key, open] as const)]));
  }

  return Object.entries(fallen ?? {}).flatMap(([key, selection]) => {
    const known = asked.get(key);
    if (known?.step.kind !== 'choices') {
      return [];
    }
    const picked = fixedOptions(known.choice)
      .filter(({ id }) => selection.options?.includes(id))
      .map(({ id, label }) => (label ? measures.text(localize(label)) : id));
    const entries = (selection.entries ?? []).flatMap((id) => {
      const entry = find(id);
      return entry ? [localize(entry.name)] : [];
    });
    const names = [...picked, ...entries].join(', ');
    const entry = known.source && find(known.source.entryId);
    const option = known.source?.option && localize(known.source.option);
    const source = entry && [localize(entry.name), option].filter(Boolean).join(': ');
    return names ? [{ key, stepId: known.step.id, text: source ? `${names} (${source})` : names }] : [];
  });
}
