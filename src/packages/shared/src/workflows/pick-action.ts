import type { Choice, ChoiceOption } from '@lorewyrm/plugin-api';

import { nestedChoiceKeys } from './nested-choice-keys';
import type { WorkflowDraftAction } from './workflow-draft';

function budgetTargets(options: readonly ChoiceOption[]): string[] {
  return options
    .flatMap(({ grants = [] }) => grants)
    .flatMap((grant) =>
      grant.type === 'choice' && grant.choice.type === 'budget' ? grant.choice.items.map(({ target }) => target) : [],
    );
}

export function pickAction(
  key: string,
  choice: Extract<Choice, { type: 'pick' }>,
  picked: readonly string[],
  ids: string[],
): WorkflowDraftAction {
  return {
    type: 'choose',
    key,
    selection: ids.length === 0 ? null : choice.options ? { options: ids } : { entries: ids },
    drops: nestedChoiceKeys(key, choice.options ?? [], ids),
    resets: budgetTargets((choice.options ?? []).filter(({ id }) => ids.includes(id) && !picked.includes(id))),
  };
}
