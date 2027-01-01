import { useLingui } from '@lingui/react/macro';

import { NumberInput, Pips } from '@lorewyrm/design-system';
import type { DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import { NoteText } from '../../links/note-text';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { ValueName } from '../../rule-engine/value-name';
import { spendsOf } from '../rest-spends';
import type { ShownResource } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import { useDieLabel } from '../use-die-label';
import { useRechargeText } from '../use-recharge-text';
import { Labelled } from './labelled';
import { ResourceCounter, ResourceNote } from './resource-list-widget.styled';

const maxPips = 10;

type ResourceUsesProps = {
  pack: PluginPack;
  values: DerivedStats['values'];
  resource: ShownResource;
  marks?: boolean;
};

export function ResourceUses({ pack, values, resource, marks }: ResourceUsesProps) {
  const { key, max, used, note } = resource;
  const { t } = useLingui();
  const localize = useLocalize();
  const play = useSheetPlay();
  const dieLabel = useDieLabel();
  const name = valueLabel(pack, key, localize);
  const rechargeText = useRechargeText(pack.sheet?.rests);
  const left = max - used;
  const count = marks ? t`${used} of ${max}` : t`${left} of ${max} left`;
  const spend = pack.sheet?.rests?.flatMap(spendsOf).find((candidate) => candidate.resource === key);
  const die = dieLabel(spend && values[spend.sides]);
  const valueText = [die, count, marks ? null : rechargeText(resource)].filter(Boolean).join(' · ');
  const change = (next: number) => play?.change({ used: { [key]: next || null } });
  const shownNote = note && <NoteText note={note} />;
  const shownName = (
    <ValueName pack={pack} valueKey={key}>
      {name}
    </ValueName>
  );

  if (max <= maxPips) {
    return (
      <Pips
        label={name}
        shownLabel={shownName}
        note={shownNote}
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
      <Labelled
        label={`${name} · ${valueText}`}
        shownLabel={
          <>
            {shownName}
            {` · ${valueText}`}
          </>
        }
      >
        {shownNote && <ResourceNote>{shownNote}</ResourceNote>}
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
