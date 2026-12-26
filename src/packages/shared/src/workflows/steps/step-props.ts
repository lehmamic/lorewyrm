import type { Dispatch, Ref } from 'react';

import type { PluginPack, StepIssue, StepOptions, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import type { WorkflowDraftAction, WorkflowDraftState } from '../workflow-draft';

export type StepProps = {
  workflow: Workflow;
  steps: readonly WorkflowStep[];
  step: WorkflowStep;
  label: string;
  state: WorkflowDraftState;
  options: StepOptions;
  issues: readonly StepIssue[];
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  asksForName: boolean;
  nameInputRef?: Ref<HTMLInputElement>;
  openStep: (stepId: string) => void;
  dispatch: Dispatch<WorkflowDraftAction>;
};
