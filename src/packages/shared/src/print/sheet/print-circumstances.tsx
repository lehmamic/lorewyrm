import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import type { Circumstance } from '../../character-sheet/roll-circumstance';
import { useMeasures } from '../../measures/use-measures';
import { PrintCircumstanceList, PrintCircumstanceShort } from './print-sheet.styled';

export function PrintRollShort({ circumstance }: { circumstance: Circumstance | undefined }) {
  return circumstance ? <PrintCircumstanceShort>{circumstance.short}</PrintCircumstanceShort> : null;
}

const keyOf = ({ short, label, reason }: Circumstance) => JSON.stringify([short, label, reason]);

export function PrintCircumstances({ rolls }: { rolls: readonly RollDescription[] }) {
  const { t } = useLingui();
  const measures = useMeasures();
  const shown = new Map(
    rolls.flatMap(({ circumstance }) => (circumstance ? [[keyOf(circumstance), circumstance] as const] : [])),
  );

  if (shown.size === 0) {
    return null;
  }
  return (
    <PrintCircumstanceList aria-label={t`Marks`}>
      {[...shown].map(([key, { short, label, reason }]) => (
        <li key={key}>
          <strong>{short}</strong> {label}: {measures.text(reason)}
        </li>
      ))}
    </PrintCircumstanceList>
  );
}
