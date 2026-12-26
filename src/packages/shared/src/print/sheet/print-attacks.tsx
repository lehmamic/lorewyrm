import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { damageText } from '../../character-sheet/actions';
import { isImpossible, rollValue } from '../../character-sheet/roll-circumstance';
import { missingValue } from '../../character-sheet/widgets/widget-props';
import { useMeasures } from '../../measures/use-measures';
import { PrintRollShort } from './print-circumstances';
import { PrintTable, type PrintTableSize } from './print-table';

type PrintAttacksProps = PrintTableSize & {
  label: string;
  attacks: readonly RollDescription[];
};

export function PrintAttacks({ label, attacks, ...size }: PrintAttacksProps) {
  const { t } = useLingui();
  const measures = useMeasures();

  return (
    <PrintTable
      label={label}
      columns={[
        { label: t`Name`, share: 30 },
        { label: t`Attack bonus / DC`, share: 14 },
        { label: t`Damage & type`, share: 22 },
        { label: t`Notes`, share: 34 },
      ]}
      rows={attacks.map((attack) => ({
        key: attack.id,
        cells: [
          attack.label ?? attack.id,
          <>
            {rollValue(attack.type === 'attack' ? attack : { ...attack, modifier: undefined })}
            <PrintRollShort circumstance={attack.circumstance} />
          </>,
          isImpossible(attack.circumstance) ? missingValue : damageText(attack.damage ?? []),
          attack.notes && measures.text(attack.notes),
        ],
      }))}
      {...size}
    />
  );
}
