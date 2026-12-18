import { useLingui } from '@lingui/react/macro';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Text } from '@dm-tool/design-system';

import { shownAttacks } from '../sheet-content';
import { RollText } from '../sheet-field.styled';
import { missingValue, type WidgetProps } from './widget-props';

export function AttacksWidget(props: WidgetProps) {
  const { t } = useLingui();
  const attacks = shownAttacks(props);

  if (attacks.length === 0) {
    return <Text>{t`Equip a weapon in the inventory to see its attacks here.`}</Text>;
  }
  return (
    <Table aria-label={props.label}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
          <TableHead>{t`Attack`}</TableHead>
          <TableHead>{t`Damage`}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {attacks.map((attack) => (
          <TableRow key={attack.id}>
            <TableCell>{attack.label ?? attack.id}</TableCell>
            <TableCell>
              <RollText>{attack.text}</RollText>
            </TableCell>
            <TableCell>{attack.damage?.map(({ text }) => text).join(' + ') ?? missingValue}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
