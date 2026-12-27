import { useLingui } from '@lingui/react/macro';

import { type Entry, traceEntries } from '@lorewyrm/plugin-api';

import { originOf } from '../../features/feature-groups';
import { valueLabel } from '../../rule-engine/value-label';
import type { WidgetProps } from '../widgets/widget-props';

export type ShownOrigin = { from: string; detail: string | null };

export function useEntryOrigin({
  pack,
  character,
  find,
  localize,
}: Pick<WidgetProps, 'pack' | 'character' | 'find' | 'localize'>): (entryId: string) => ShownOrigin | null {
  const { t } = useLingui();
  const traced = new Map(traceEntries(character, find).map((one) => [one.id as string, one]));

  return (entryId) => {
    const one = traced.get(entryId);
    const origin = one && originOf(one);
    if (origin?.kind !== 'entry') {
      return null;
    }
    const from: Entry | null = find(origin.entryId);
    const { step } = origin;
    const level = step?.at;
    const detail =
      step &&
      (step.track === 'level' ? t`Level ${level}` : `${valueLabel(pack, step.track, localize)} ${String(level)}`);
    return { from: from ? localize(from.name) : origin.entryId, detail: detail ?? null };
  };
}
