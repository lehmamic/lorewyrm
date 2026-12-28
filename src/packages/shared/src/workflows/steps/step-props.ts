import type { Dispatch } from 'react';

import type { CharacterDraft, PluginPack, StepIssue, StepOptions, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import type { OfferedChoice } from '../../features/offered-choices';
import type { OptionsByStep } from '../summary/use-options-by-step';
import type { WorkflowDraftAction, WorkflowDraftState } from '../workflow-draft';

export type StepProps = {
  workflow: Workflow;
  steps: readonly WorkflowStep[];
  step: WorkflowStep;
  label: string;
  state: WorkflowDraftState;
  options: StepOptions;
  // False while the options are those of a former character, or could not be loaded.
  areOptionsCurrent: boolean;
  issues: readonly StepIssue[];
  // Also of a step that was not left yet, for what still has to be chosen.
  openIssues: readonly StepIssue[];
  // Of all steps, null while they load.
  optionsByStep: OptionsByStep | null;
  offered: readonly OfferedChoice[];
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  // The character as it was before the workflow, null while it is created.
  finished: CharacterDraft | null;
  openStep: (stepId: string) => void;
  fallenNames?: readonly string[];
  dispatch: Dispatch<WorkflowDraftAction>;
};
