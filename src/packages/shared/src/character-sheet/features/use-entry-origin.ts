import { useLingui } from '@lingui/react/macro';

import { choiceKey, type PluginPack, type SheetField, traceEntries } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../../characters/additions-context';
import { type Origin, originOf, originsOf } from '../../features/feature-groups';
import { valueLabel } from '../../rule-engine/value-label';
import type { WidgetProps } from '../widgets/widget-props';

export type ShownOrigin = { from: string; detail: string | null };

export type ListedOrigin = ShownOrigin & { kind: Origin['kind']; entryId: string | null };

type OriginProps = Pick<WidgetProps, 'pack' | 'character' | 'find' | 'localize'>;

function featuresOfWorkflowChoices({ workflows = [] }: PluginPack): ReadonlyMap<string, string> {
  return new Map(
    workflows.flatMap(({ id, steps }) =>
      steps.flatMap(({ choices = [] }) =>
        choices.flatMap((choice) => (choice.feature ? [[choiceKey(id, choice.id), choice.feature] as const] : [])),
      ),
    ),
  );
}

function useTracedOrigins({ pack, character, find, localize }: OriginProps) {
  const { t } = useLingui();
  const findAddition = useFindAddition();
  const traced = new Map(traceEntries(character, find).map((one) => [one.id as string, one]));
  const features = featuresOfWorkflowChoices(pack);

  const shown = (entryId: string, origin: Origin): ListedOrigin => {
    const { kind } = origin;
    if (origin.kind === 'own') {
      return { kind, entryId: null, from: t`Own choice`, detail: null };
    }
    if (origin.kind === 'added') {
      return { kind, entryId: null, from: findAddition(entryId)?.origin ?? t`Added`, detail: null };
    }
    const from = find(origin.entryId);
    const { step } = origin;
    const level = step?.at;
    const detail =
      step &&
      (step.track === 'level' ? t`Level ${level}` : `${valueLabel(pack, step.track, localize)} ${String(level)}`);
    return { kind, entryId: origin.entryId, from: from ? localize(from.name) : origin.entryId, detail: detail ?? null };
  };

  return { traced, featureOfChoice: (key: string) => features.get(key), shown };
}

export function useEntryOrigins(props: OriginProps): (entryId: string, field: SheetField) => ListedOrigin[] {
  const { traced, featureOfChoice, shown } = useTracedOrigins(props);

  return (entryId, field) => {
    const one = traced.get(entryId);
    return one ? originsOf(one, field, featureOfChoice).map((origin) => shown(entryId, origin)) : [];
  };
}

export function useEntryOrigin(props: OriginProps): (entryId: string) => ShownOrigin | null {
  const { traced, featureOfChoice, shown } = useTracedOrigins(props);

  return (entryId) => {
    const one = traced.get(entryId);
    const origin = one && originOf(one, featureOfChoice);
    return origin?.kind === 'entry' ? shown(entryId, origin) : null;
  };
}
