import { useId } from 'react';

import type { CharacterDraft, Choice, OpenChoice, PluginPack } from '@dm-tool/system-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { useLocalize } from '../../rule-engine/use-localize';
import { AssignChoice } from './assign-choice';
import { BudgetChoice } from './budget-choice';
import { ChoiceError, ChoiceLegend, ChoiceRoot } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { PickChoice } from './pick-choice';
import { RollChoice } from './roll-choice';
import { TableChoice } from './table-choice';

type ChoiceFieldProps = {
  open: OpenChoice;
  error: string | undefined;
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  dispatch: ChoiceProps<'pick'>['dispatch'];
};

function ChoiceInput({ choice, ...props }: Omit<ChoiceProps<'pick'>, 'choice'> & { choice: Choice }) {
  switch (choice.type) {
    case 'pick':
      return <PickChoice choice={choice} {...props} />;
    case 'assign':
      return <AssignChoice choice={choice} {...props} />;
    case 'roll':
      return <RollChoice choice={choice} {...props} />;
    case 'table':
      return <TableChoice choice={choice} {...props} />;
    case 'budget':
      return <BudgetChoice choice={choice} {...props} />;
  }
}

export function ChoiceField({ open: { key, choice }, error, character, ...props }: ChoiceFieldProps) {
  const localize = useLocalize();
  const errorId = useId();
  const label = choice.label ? localize(choice.label) : choice.id;

  return (
    <ChoiceRoot aria-describedby={error ? errorId : undefined}>
      <ChoiceLegend>{label}</ChoiceLegend>
      {error && <ChoiceError id={errorId}>{error}</ChoiceError>}
      <ChoiceInput
        choiceKey={key}
        choice={choice}
        label={label}
        selection={character.choices[key]}
        character={character}
        {...props}
      />
    </ChoiceRoot>
  );
}
