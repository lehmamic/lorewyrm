import { useLingui } from '@lingui/react/macro';

import { HitPointBar, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { useMeasures } from '../measures/use-measures';
import { CoreValueItem, CoreValueItems, CoreValueRoot } from './core-value-list.styled';
import type { CharacterCoreValues, CoreValue } from './core-values';

type CoreValueListProps = { hitPoints?: CharacterCoreValues['hitPoints']; values: readonly CoreValue[] };

export function CoreValueList({ hitPoints = [], values }: CoreValueListProps) {
  const { t } = useLingui();
  const measures = useMeasures();

  if (hitPoints.length === 0 && values.length === 0) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {t`No values to show`}
      </Text>
    );
  }

  return (
    <CoreValueRoot>
      {hitPoints.map(({ key, label, max, used, temporary }) => {
        const current = max - used;

        return (
          <HitPointBar
            key={key}
            label={label}
            current={current}
            max={max}
            valueLabel={temporary > 0 ? t`${current} of ${max}, ${temporary} temporary` : t`${current} of ${max}`}
            temporary={temporary > 0 ? { points: temporary, label: t`+${temporary} temporary` } : undefined}
          />
        );
      })}
      {values.length > 0 && (
        <CoreValueItems>
          {values.map(({ key, label, value }) => {
            const shown = measures.labelled({ label, value });

            return (
              <CoreValueItem key={key}>
                <dt>{shown.label}</dt>
                <dd>{shown.value}</dd>
              </CoreValueItem>
            );
          })}
        </CoreValueItems>
      )}
    </CoreValueRoot>
  );
}
