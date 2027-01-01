import { Fragment } from 'react';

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
import { shortenText } from './print-density';

type PrintActionProps = { item: PrintActionItem; longest: number | null };

const maxBoxes = 10;

function Uses({ uses: { name, max, rest, note }, longest }: { uses: PrintUses; longest: number | null }) {
  const measures = useMeasures();

  return (
    <PrintActionUses>
      <span>{measures.text(name)}</span>
      {note && <PrintActionTerm>{longest === null ? note : shortenText(note, longest)}</PrintActionTerm>}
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

function Damage({ text }: { text: string | null }) {
  const { rollTypeLabel } = useRollLabels();

  return (
    text && (
      <PrintActionRoll>
        <PrintActionTerm>{rollTypeLabel('damage')}</PrintActionTerm> <strong>{text}</strong>
      </PrintActionRoll>
    )
  );
}

export function PrintAction({ item: { action, group, uses }, longest }: PrintActionProps) {
  const { rollTypeLabel } = useRollLabels();
  const measures = useMeasures();
  const description = action.description && measures.text(action.description);

  return (
    <PrintActionRoot>
      <PrintActionHead>
        <span>
          <PrintActionName>{measures.text(action.name)}</PrintActionName>
          {group && <PrintActionGroup>{group}</PrintActionGroup>}
        </span>
        <PrintActionRolls>
          {action.checks.map(({ roll, damage }) => (
            <Fragment key={roll.id}>
              <PrintActionRoll>
                <PrintActionTerm>{rollTypeLabel(roll.type)}</PrintActionTerm>{' '}
                <strong>{isImpossible(roll.circumstance) ? missingValue : roll.text}</strong>
                <PrintRollShort circumstance={roll.circumstance} />
              </PrintActionRoll>
              <Damage text={damageText(damage, roll.circumstance)} />
            </Fragment>
          ))}
          <Damage text={damageText(action.damage)} />
        </PrintActionRolls>
      </PrintActionHead>
      {action.properties && <PrintActionProperties>{measures.text(action.properties)}</PrintActionProperties>}
      {description && <div>{longest === null ? description : shortenText(description, longest)}</div>}
      {uses && <Uses uses={uses} longest={longest} />}
    </PrintActionRoot>
  );
}
