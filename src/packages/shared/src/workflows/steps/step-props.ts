import type { Dispatch } from 'react';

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
  openStep: (stepId: string) => void;
  dispatch: Dispatch<WorkflowDraftAction>;
};
