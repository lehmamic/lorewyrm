import type { Dispatch } from 'react';

import type { PluginPack, StepIssue, StepOptions, Workflow, WorkflowStep } from '@dm-tool/system-api';

import type { WorkflowDraftAction, WorkflowDraftState } from '../workflow-draft';

export type StepProps = {
  workflow: Workflow;
  step: WorkflowStep;
  label: string;
  state: WorkflowDraftState;
  options: StepOptions;
  issues: readonly StepIssue[];
  pack: PluginPack;
  pluginId: string;
  dispatch: Dispatch<WorkflowDraftAction>;
};
