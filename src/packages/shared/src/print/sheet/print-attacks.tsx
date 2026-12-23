import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import { useMeasures } from '../../measures/use-measures';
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
          attack.type === 'attack' && attack.modifier !== undefined ? signed(attack.modifier) : attack.text,
          attack.damage?.map(({ text }) => text).join(' + '),
          attack.notes && measures.text(attack.notes),
        ],
      }))}
      {...size}
    />
  );
}
