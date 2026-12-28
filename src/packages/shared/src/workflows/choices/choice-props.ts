import type { Dispatch } from 'react';

import type { CharacterDraft, Choice, ChoiceSelection, ChoiceState, PluginPack } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import type { ShownOwnedOption } from '../fixed-owned';
import type { WorkflowDraftAction } from '../workflow-draft';
import type { TileBonus } from './tile-bonus';

export type NewPicksLimit = { former: readonly string[]; max: number; reason: string };

export type ChoiceProps<TType extends Choice['type']> = {
  choiceKey: string;
  choice: Extract<Choice, { type: TType }>;
  label: string;
  selection: ChoiceSelection | undefined;
  state: ChoiceState | undefined;
  owned: readonly ShownOwnedOption[];
  // Ids and names of the entries the step lists below its blocks, "Already yours" does not repeat them.
  shownBelow?: ReadonlySet<string>;
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  newPicks?: NewPicksLimit;
  memberKeys?: readonly string[];
  startsOpen?: boolean;
  bonuses?: readonly TileBonus[];
  dispatch: Dispatch<WorkflowDraftAction>;
};
