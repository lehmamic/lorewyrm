import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';

import { useMeasures } from '../../measures/use-measures';
import { shownAttacks } from '../sheet-content';
import { RollText } from '../sheet-field.styled';
import { SheetTable } from './sheet-table';
import { missingValue, type WidgetProps } from './widget-props';

export function AttacksWidget(props: WidgetProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const attacks = shownAttacks(props);

  if (attacks.length === 0) {
    return <Text>{t`Equip a weapon in the inventory to see its attacks here.`}</Text>;
  }
  return (
    <SheetTable
      label={props.label}
      columns={[t`Name`, t`Attack`, t`Damage`, t`Notes`]}
      rows={attacks.map((attack) => ({
        id: attack.id,
        cells: [
          attack.label ?? attack.id,
          <RollText key="attack">{attack.text}</RollText>,
          attack.damage?.map(({ text }) => text).join(' + ') || missingValue,
          attack.notes ? measures.text(attack.notes) : null,
        ],
      }))}
    />
  );
}
