import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { isImpossible, rollValue } from '../../character-sheet/roll-circumstance';
import { missingValue } from '../../character-sheet/widgets/widget-props';
import { useMeasures } from '../../measures/use-measures';
import { PrintRollShort } from './print-circumstances';
import { PrintTable } from './print-table';

type PrintAttacksProps = {
  label: string;
  attacks: readonly RollDescription[];
  rowHeight: number;
  rowCount?: number;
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
          isImpossible(attack.circumstance) ? missingValue : attack.damage?.map(({ text }) => text).join(' + '),
          attack.notes && measures.text(attack.notes),
        ],
      }))}
      {...size}
    />
  );
}
