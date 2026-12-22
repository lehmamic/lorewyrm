import { useLingui } from '@lingui/react/macro';

import { NumberInput, Pips, Text } from '@lorewyrm/design-system';

import { valueLabel } from '../../rule-engine/value-label';
import { shownResources } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import { Labelled } from './labelled';
import { ResourceCounter, ResourceGrid } from './resource-list-widget.styled';
import { missingValue, type WidgetProps } from './widget-props';

const maxPips = 10;

export function ResourceListWidget(props: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const { field, isDense, label, pack, localize } = props;
  const resources = shownResources(field, props);

  if (field.marks && isDense) {
    return null;
  }
  if (resources.length === 0) {
    return (
      <Labelled label={label}>
        <Text>{missingValue}</Text>
      </Labelled>
    );
  }
  const grid = (
    <ResourceGrid role="group" aria-label={label}>
      {resources.map(({ key, max, used, recharge }) => {
        const name = valueLabel(pack, key, localize);
        const rest = pack.sheet?.rests?.find((candidate) => recharge && candidate.recharge.includes(recharge));
        const left = max - used;
        const count = field.marks ? t`${used} of ${max}` : t`${left} of ${max} left`;
        const valueText = rest && !field.marks ? `${count} · ${localize(rest.label)}` : count;
        const change = (next: number) => play?.change({ used: { [key]: next || null } });

        if (max <= maxPips) {
          return (
            <Pips
              key={key}
              label={name}
              used={used}
              max={max}
              valueLabel={valueText}
              pipLabel={(position) => (field.marks ? t`${name}: mark ${position}` : t`${name}: use ${position}`)}
              onUsedChange={play ? change : undefined}
            />
          );
        }
        return (
          <ResourceCounter key={key}>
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
      })}
    </ResourceGrid>
  );
  return field.marks ? <Labelled label={label}>{grid}</Labelled> : grid;
}
