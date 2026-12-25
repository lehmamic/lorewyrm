import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import type { Circumstance } from '../../character-sheet/roll-circumstance';
import { useMeasures } from '../../measures/use-measures';
import { PrintNote } from './print-note';
import { PrintCircumstanceList, PrintCircumstanceShort } from './print-sheet.styled';

export function PrintRollShort({ circumstance }: { circumstance: Circumstance | undefined }) {
  return circumstance ? <PrintCircumstanceShort>{circumstance.short}</PrintCircumstanceShort> : null;
}

const keyOf = ({ short, label, reason }: Circumstance) => JSON.stringify([short, label, reason]);

type PrintCircumstancesProps = { rolls: readonly RollDescription[]; shown?: number | null };

export function PrintCircumstances({ rolls, shown: count = null }: PrintCircumstancesProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const shown = new Map(
    rolls.flatMap(({ circumstance }) => (circumstance ? [[keyOf(circumstance), circumstance] as const] : [])),
  );

  if (shown.size === 0) {
    return null;
  }
  const listed = [...shown].slice(0, count ?? shown.size);
  return (
    <PrintCircumstanceList aria-label={t`Marks`} data-marks-list={shown.size}>
      {listed.map(([key, { short, label, reason }]) => (
        <li key={key}>
          <strong>{short}</strong> {label}: {measures.text(reason)}
        </li>
      ))}
      {listed.length < shown.size && (
        <li>
          <PrintNote count={shown.size - listed.length} />
        </li>
      )}
    </PrintCircumstanceList>
  );
}
