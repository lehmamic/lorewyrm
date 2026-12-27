import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { type SelectionChange, withChanges } from '../../features/list-selection';

type OfferedKeys = (character: CharacterDraft) => Promise<ReadonlySet<string>>;

// Why: mirrors RemoveClosedChoices of the server, a change can close choices that were made behind it.
export async function changeChoicesOf(
  character: CharacterDraft,
  changes: readonly SelectionChange[],
  offeredKeysOf: OfferedKeys,
): Promise<CharacterDraft> {
  const before = await offeredKeysOf(character);
  let changed = { ...character, choices: withChanges(character.choices, changes) };
  for (;;) {
    const offered = await offeredKeysOf(changed);
    const closed = Object.keys(changed.choices).filter((key) => before.has(key) && !offered.has(key));
    if (closed.length === 0) {
      return changed;
    }
    const choices = Object.entries(changed.choices).filter(([key]) => !closed.includes(key));
    changed = { ...changed, choices: Object.fromEntries(choices) };
  }
}
