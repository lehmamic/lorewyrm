import { Trans, useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';

import { VisuallyHidden } from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type Choice,
  type ChoiceSelection,
  type ChoiceState,
  type OpenChoice,
  type PluginPack,
  splitPickKey,
} from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { useFindAddition } from '../../characters/additions-context';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { fixedOwned, isShownBelow } from '../fixed-owned';
import { useMeasuredState } from '../measured-state';
import { originOfChoice } from '../origin-of-choice';
import { OwnedList } from '../owned-list';
import { withPickNumber } from '../pick-number';
import { takenBack } from '../score-parts';
import { AssignChoice } from './assign-choice';
import { BudgetChoice } from './budget-choice';
import { ChoiceError, ChoiceExplanation, ChoiceHint, ChoiceLegend, ChoiceRoot } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';
import { PickChoice } from './pick-choice';
import { RollChoice } from './roll-choice';
import { SuggestionButtons } from './suggestion-buttons';
import { TableChoice } from './table-choice';

export type ChoiceFieldProps = {
  open: OpenChoice;
  state?: ChoiceState;
  error: string | undefined;
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  selection?: ChoiceSelection;
  newPicks?: ChoiceProps<'pick'>['newPicks'];
  lockedPicks?: ChoiceProps<'pick'>['lockedPicks'];
  memberKeys?: ChoiceProps<'pick'>['memberKeys'];
  offered?: ChoiceProps<'pick'>['offered'];
  states?: ChoiceProps<'pick'>['states'];
  startsOpen?: boolean;
  packages?: ChoiceProps<'pick'>['packages'];
  shownBelow?: ChoiceProps<'pick'>['shownBelow'];
  bonuses?: ChoiceProps<'pick'>['bonuses'];
  // The title above the field, what it already says is not shown twice.
  title?: string;
  origins?: ReactNode;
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

export function ChoiceField({
  open: { key, choice },
  state: shownState,
  error,
  character,
  selection = character.choices[key],
  bonuses = [],
  newPicks,
  dispatch: save,
  title,
  origins,
  ...props
}: ChoiceFieldProps) {
  const localize = useLocalize();
  const { t } = useLingui();
  const optionalId = useId();
  const measures = useMeasures();
  const find = useFindEntry(props.pack);
  const findAddition = useFindAddition();
  const state = useMeasuredState(shownState);
  const owner = originOfChoice(key, find);
  const origin = owner && localize(owner.name);
  const errorId = useId();
  const explanationId = useId();
  const label = withPickNumber(choice.label ? localize(choice.label) : choice.id, splitPickKey(key).pick);
  const explanation = state?.description ?? (choice.description && measures.text(localize(choice.description)));
  const owned =
    state?.owned ?? fixedOwned({ key, choice }, character, find, localize, (id) => findAddition(id)?.origin);
  const dispatch: typeof save = (action) => {
    const context = { character, pack: props.pack, bonuses };
    [action, ...takenBack(action, { key, choice }, context)].forEach(save);
  };
  const describedBy = [choice.optional && optionalId, explanation && explanationId, error && errorId]
    .filter(Boolean)
    .join(' ');

  return (
    <ChoiceRoot aria-describedby={describedBy || undefined}>
      <ChoiceLegend $isHidden={label === title}>{label}</ChoiceLegend>
      {origins ??
        (owner &&
          origin &&
          origin !== label &&
          (origin === title ? (
            // A paragraph, because the flows of the plugin preview read the source from it.
            <VisuallyHidden asChild>
              <p>{t`From ${origin}`}</p>
            </VisuallyHidden>
          ) : (
            <ChoiceHint>
              <Trans>
                From <EntryName entryId={owner.id}>{origin}</EntryName>
              </Trans>
            </ChoiceHint>
          )))}
      {choice.optional && <ChoiceHint id={optionalId}>{t`Optional`}</ChoiceHint>}
      {explanation && (
        <ChoiceExplanation id={explanationId}>
          <PluginText self={owner?.id}>{explanation}</PluginText>
        </ChoiceExplanation>
      )}
      {error && <ChoiceError id={errorId}>{error}</ChoiceError>}
      {choice.type !== 'pick' && choice.type !== 'table' && (
        <OwnedList
          owned={owned.filter((one) => !isShownBelow(one, props.shownBelow))}
          pack={props.pack}
          sheet={props.sheet}
        />
      )}
      <SuggestionButtons
        items={[
          { key, choice, state, selection, newPicks },
          ...bonuses.map((bonus) => ({ ...bonus, selection: character.choices[bonus.key] })),
        ]}
        character={character}
        pack={props.pack}
        dispatch={dispatch}
      />
      <ChoiceInput
        bonuses={bonuses}
        choiceKey={key}
        choice={choice}
        label={label}
        selection={selection}
        state={state}
        owned={owned}
        character={character}
        newPicks={newPicks}
        {...props}
        dispatch={dispatch}
      />
    </ChoiceRoot>
  );
}
