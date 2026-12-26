import { useLingui } from '@lingui/react/macro';

import { NumberInput, Pips } from '@lorewyrm/design-system';
import type { DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { restOfRecharge, type ShownResource } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import { useDieLabel } from '../use-die-label';
import { Labelled } from './labelled';
import { ResourceCounter } from './resource-list-widget.styled';

const maxPips = 10;

type ResourceUsesProps = {
  pack: PluginPack;
  values: DerivedStats['values'];
  resource: ShownResource;
  marks?: boolean;
};

export function ResourceUses({ pack, values, resource, marks }: ResourceUsesProps) {
  const { key, max, used, recharge } = resource;
  const { t } = useLingui();
  const localize = useLocalize();
  const play = useSheetPlay();
  const dieLabel = useDieLabel();
  const name = valueLabel(pack, key, localize);
  const rest = restOfRecharge(pack.sheet?.rests ?? [], recharge);
  const left = max - used;
  const count = marks ? t`${used} of ${max}` : t`${left} of ${max} left`;
  const spend = pack.sheet?.rests?.find((candidate) => candidate.spend?.resource === key)?.spend;
  const die = dieLabel(spend && values[spend.sides]);
  const valueText = [die, count, rest && !marks ? localize(rest.label) : null].filter(Boolean).join(' · ');
  const change = (next: number) => play?.change({ used: { [key]: next || null } });

  if (max <= maxPips) {
    return (
      <Pips
        label={name}
        used={used}
        max={max}
        valueLabel={valueText}
        pipLabel={(position) => (marks ? t`${name}: mark ${position}` : t`${name}: use ${position}`)}
        onUsedChange={play ? change : undefined}
      />
    );
  }
  return (
    <ResourceCounter>
      <Labelled label={`${name} · ${valueText}`}>
        {play && (
          <NumberInput
            aria-label={t`${name} left`}
            value={left}
            min={0}
            max={max}
            onValueChange={(next) => next !== null && change(max - next)}
            decrementLabel={t`Use one`}
            incrementLabel={t`Give one back`}
          />
        )}
      </Labelled>
    </ResourceCounter>
  );
}
