import type { StepOptions } from '@lorewyrm/plugin-api';

import type { PickMember } from '../../features/chosen-lists';
import { joinedPick, joinedPicks, selectionOfPicks } from '../../features/list-selection';
import { mergedState } from '../../features/merged-state';
import { ChoiceField, type ChoiceFieldProps } from './choice-field';

type JoinedChoiceFieldProps = Omit<ChoiceFieldProps, 'open' | 'state' | 'selection' | 'memberKeys' | 'bonuses'> & {
  members: readonly PickMember[];
  states: StepOptions['states'];
};

// Several choices of one list as one field.
export function JoinedChoiceField({ members, states, ...props }: JoinedChoiceFieldProps) {
  const choice = joinedPick(members);
  const picked = joinedPicks(members, props.character.choices);

  return (
    <ChoiceField
      {...props}
      open={{ key: members[0]!.key, choice }}
      selection={picked.length > 0 ? selectionOfPicks(choice, picked) : undefined}
      state={mergedState(members, states, props.character.choices)}
      memberKeys={members.map((member) => member.key)}
    />
  );
}
