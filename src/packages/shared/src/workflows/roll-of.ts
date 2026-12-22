import type { RollDescription } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';

export function rollOf(sheet: CharacterSheetData | null, entryId: string): RollDescription | undefined {
  return sheet?.rolls.find((roll) => roll.entry === entryId && roll.proficiency !== undefined);
}
