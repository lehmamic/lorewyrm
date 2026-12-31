import type { Dispatch, ReactNode } from 'react';

import type {
  CharacterDraft,
  Choice,
  ChoiceOption,
  ChoiceSelection,
  ChoiceState,
  OpenChoice,
  PluginPack,
  StepOptions,
} from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import type { TextPart } from '../../links/text-part';
import type { ShownOwnedOption } from '../fixed-owned';
import type { WorkflowDraftAction } from '../workflow-draft';
import type { TileBonus } from './tile-bonus';

export type NewPicksLimit = { former: readonly string[]; max: number; reason: string };

// How the options of a choice show as packages of goods.
export type PackageView = {
  // Undefined for an option without goods, such as coins only.
  contents: (option: ChoiceOption) => TextPart[] | undefined;
  nested: (optionId: string) => ReactNode;
};

export type ChoiceProps<TType extends Choice['type']> = {
  choiceKey: string;
  choice: Extract<Choice, { type: TType }>;
  label: string;
  selection: ChoiceSelection | undefined;
  state: ChoiceState | undefined;
  owned: readonly ShownOwnedOption[];
  // Ids and names listed below the blocks, not repeated under "Already yours".
  shownBelow?: ReadonlySet<string>;
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  newPicks?: NewPicksLimit;
  // Earlier picks that cannot be taken back.
  lockedPicks?: readonly string[];
  memberKeys?: readonly string[];
  offered?: readonly OpenChoice[];
  states?: StepOptions['states'];
  startsOpen?: boolean;
  packages?: PackageView;
  bonuses?: readonly TileBonus[];
  dispatch: Dispatch<WorkflowDraftAction>;
};
