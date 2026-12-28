import { useLingui } from '@lingui/react/macro';

import { choiceKey, type PluginPack, traceEntries } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../../characters/additions-context';
import { type FeatureOfChoice, type Origin, originsOf } from '../../features/feature-groups';
import { valueLabel } from '../../rule-engine/value-label';
import type { WidgetProps } from '../widgets/widget-props';

export type ShownOrigin = { kind: Origin['kind']; from: string; detail: string | null };

type OriginProps = Pick<WidgetProps, 'pack' | 'character' | 'find' | 'localize'> & Partial<Pick<WidgetProps, 'field'>>;

export function featuresOfWorkflowChoices({ workflows = [] }: PluginPack): FeatureOfChoice {
  const features = new Map(
    workflows.flatMap(({ id, steps }) =>
      steps.flatMap(({ choices = [] }) => choices.map((choice) => [choiceKey(id, choice.id), choice.feature] as const)),
    ),
  );
  return (key) => features.get(key);
}

export function useEntryOrigins(
  { field, pack, character, find, localize }: OriginProps,
  featureOfChoice: FeatureOfChoice,
): (entryId: string) => ShownOrigin[] {
  const { t } = useLingui();
  const findAddition = useFindAddition();
  const traced = new Map(traceEntries(character, find).map((one) => [one.id as string, one]));

  const shown = (entryId: string, origin: Origin): ShownOrigin => {
    const { kind } = origin;
    if (origin.kind === 'own') {
      return { kind, from: t`Own choice`, detail: null };
    }
    if (origin.kind === 'added') {
      return { kind, from: findAddition(entryId)?.origin ?? t`Added`, detail: null };
    }
    const from = find(origin.entryId);
    const { step } = origin;
    const level = step?.at;
    const detail =
      step &&
      (step.track === 'level' ? t`Level ${level}` : `${valueLabel(pack, step.track, localize)} ${String(level)}`);
    return { kind, from: from ? localize(from.name) : origin.entryId, detail: detail ?? null };
  };

  return (entryId) => {
    const one = traced.get(entryId);
    return one ? originsOf(one, field, featureOfChoice).map((origin) => shown(entryId, origin)) : [];
  };
}

export function useEntryOrigin(props: OriginProps): (entryId: string) => ShownOrigin | null {
  const originsOfEntry = useEntryOrigins(props, featuresOfWorkflowChoices(props.pack));

  return (entryId) => originsOfEntry(entryId).find(({ kind }) => kind === 'entry') ?? null;
}
