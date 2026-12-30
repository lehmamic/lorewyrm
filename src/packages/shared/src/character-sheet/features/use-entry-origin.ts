import { useLingui } from '@lingui/react/macro';

import { type CharacterDraft, choiceKey, type PluginPack, splitPickKey } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../../characters/additions-context';
import { featureOf } from '../../features/chosen-lists';
import { type FeatureOfChoice, type Origin, originsOf, type RoleFilter } from '../../features/feature-groups';
import type { OfferedChoice } from '../../features/offered-choices';
import { traceEntries } from '../../rule-engine/character-entries';
import type { PackFind } from '../../rule-engine/pack-find';
import { valueLabel } from '../../rule-engine/value-label';
import type { WidgetProps } from '../widgets/widget-props';

export type ShownOrigin = { kind: Origin['kind']; entryId: string | null; from: string; detail: string | null };

type OriginProps = Pick<WidgetProps, 'pack' | 'character' | 'find' | 'localize'> & Partial<Pick<WidgetProps, 'field'>>;

export function featuresOfWorkflowChoices({ workflows = [] }: PluginPack): FeatureOfChoice {
  const features = new Map(
    workflows.flatMap(({ id, steps }) =>
      steps.flatMap(({ choices = [] }) => choices.map((choice) => [choiceKey(id, choice.id), choice.feature] as const)),
    ),
  );
  return (key) => features.get(splitPickKey(key).base);
}

// Also of the choices that the plugin offers only while a workflow runs.
export function featuresOfOfferedChoices(
  pack: PluginPack,
  offered: readonly OfferedChoice[],
  selections: CharacterDraft['choices'],
  find: PackFind,
): FeatureOfChoice {
  const featureInPack = featuresOfWorkflowChoices(pack);
  return (key) => {
    const open = offered.find((one) => one.key === key);
    return (open && featureOf(open, offered, selections, find)) ?? featureInPack(key);
  };
}

export function useEntryOrigins(
  { field, pack, character, find, localize }: OriginProps,
  featureOfChoice: FeatureOfChoice,
): (entryId: string, filter?: RoleFilter) => ShownOrigin[] {
  const { t } = useLingui();
  const findAddition = useFindAddition();
  const traced = new Map(traceEntries(character, find).map((one) => [one.id as string, one]));

  const shown = (entryId: string, origin: Origin): ShownOrigin => {
    const { kind } = origin;
    if (origin.kind === 'own') {
      return { kind, entryId: null, from: t`Own choice`, detail: null };
    }
    if (origin.kind === 'bought') {
      return { kind, entryId: null, from: t`Bought`, detail: null };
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
    return {
      kind,
      entryId: origin.entryId,
      from: from ? localize(from.name) : origin.entryId,
      detail: detail ?? null,
    };
  };

  return (entryId, filter = field) => {
    const one = traced.get(entryId);
    return one ? originsOf(one, filter, featureOfChoice).map((origin) => shown(entryId, origin)) : [];
  };
}

export function useEntryOrigin(props: OriginProps): (entryId: string) => ShownOrigin | null {
  const originsOfEntry = useEntryOrigins(props, featuresOfWorkflowChoices(props.pack));

  return (entryId) => originsOfEntry(entryId).find(({ kind }) => kind === 'entry') ?? null;
}
