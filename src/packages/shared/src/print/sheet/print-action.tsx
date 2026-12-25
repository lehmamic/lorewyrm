import { PrintMark, PrintMarkShape } from '@lorewyrm/design-system';

import { damageText } from '../../character-sheet/actions';
import { isImpossible } from '../../character-sheet/roll-circumstance';
import { missingValue } from '../../character-sheet/widgets/widget-props';
import { useRollLabels } from '../../compendium/use-roll-labels';
import { useMeasures } from '../../measures/use-measures';
import {
  PrintActionBoxes,
  PrintActionGroup,
  PrintActionHead,
  PrintActionName,
  PrintActionProperties,
  PrintActionRoll,
  PrintActionRolls,
  PrintActionRoot,
  PrintActionTerm,
  PrintActionUses,
} from './print-action.styled';
import { PrintRollShort } from './print-circumstances';
import type { PrintActionItem, PrintUses } from './print-content';

const maxBoxes = 10;

function Uses({ uses: { name, max, rest } }: { uses: PrintUses }) {
  const measures = useMeasures();

  return (
    <PrintActionUses>
      <span>{measures.text(name)}</span>
      {max <= maxBoxes ? (
        <PrintActionBoxes role="img" aria-label={String(max)}>
          {Array.from({ length: max }, (_, index) => (
            <PrintMark key={index} shape={PrintMarkShape.Square} />
          ))}
        </PrintActionBoxes>
      ) : (
        <strong>{max}</strong>
      )}
      {rest && <PrintActionTerm>· {rest}</PrintActionTerm>}
    </PrintActionUses>
  );
}

export function PrintAction({ item: { action, group, uses } }: { item: PrintActionItem }) {
  const { rollTypeLabel } = useRollLabels();
  const measures = useMeasures();
  const damage = damageText(action);

  return (
    <PrintActionRoot>
      <PrintActionHead>
        <span>
          <PrintActionName>{measures.text(action.name)}</PrintActionName>
          {group && <PrintActionGroup>{group}</PrintActionGroup>}
        </span>
        <PrintActionRolls>
          {action.checks.map((check) => (
            <PrintActionRoll key={check.id}>
              <PrintActionTerm>{rollTypeLabel(check.type)}</PrintActionTerm>{' '}
              <strong>{isImpossible(check.circumstance) ? missingValue : check.text}</strong>
              <PrintRollShort circumstance={check.circumstance} />
            </PrintActionRoll>
          ))}
          {damage && (
            <PrintActionRoll>
              <PrintActionTerm>{rollTypeLabel('damage')}</PrintActionTerm> <strong>{damage}</strong>
            </PrintActionRoll>
          )}
        </PrintActionRolls>
      </PrintActionHead>
      {action.properties && <PrintActionProperties>{measures.text(action.properties)}</PrintActionProperties>}
      {action.description && <div>{measures.text(action.description)}</div>}
      {uses && <Uses uses={uses} />}
    </PrintActionRoot>
  );
}
