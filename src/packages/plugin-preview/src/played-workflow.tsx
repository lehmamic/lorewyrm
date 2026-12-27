import { useEffect, useMemo, useState } from 'react';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';
import {
  keptChoicesOf,
  type ShownSteps,
  StepInputsProvider,
  useStepInputsOf,
  WorkflowRunner,
  type WorkflowSaving,
} from '@lorewyrm/shared/workflows';

import { completed, type PlayedCharacter, saved } from './played-character';
import type { SheetState } from './sheet-state';

const noRuleOptions: never[] = [];

export type ChangePlayed = (change: (played: PlayedCharacter) => PlayedCharacter) => void;

type PlayedWorkflowProps = {
  pack: PluginPack;
  pluginId: string;
  played: PlayedCharacter & { open: NonNullable<PlayedCharacter['open']> };
  onChange: ChangePlayed;
  requestedStep: string | null;
  view: string;
  onState: (state: SheetState) => void;
};

export function PlayedWorkflow(props: PlayedWorkflowProps) {
  const { pack, pluginId, played, onChange, requestedStep, view, onState } = props;
  const { open, finished } = played;
  const workflow = pack.workflows?.find(({ id }) => id === open.workflow);
  const workflowId = open.workflow;
  const kept = useMemo(
    () => (pack.ruleOptions && finished && workflow ? JSON.stringify(keptChoicesOf(finished, workflow)) : null),
    [finished, pack, workflow],
  );
  const inputs = useStepInputsOf(pack, noRuleOptions, kept);
  const before = useMemo(() => {
    if (!finished) {
      return null;
    }
    const { play: _, ...character } = finished;
    return character;
  }, [finished]);
  const saving = useMemo(
    (): WorkflowSaving => ({
      saveDraft: ({ stepId, state, name }) => {
        const character = JSON.parse(state) as CharacterDraft;
        onChange((current) => saved(current, workflowId, { stepId, character, name }));
        return Promise.resolve();
      },
      complete: () => {
        onChange(completed);
        return Promise.resolve();
      },
      // Why: what is shown is what output() answers.
      autosaveDelay: 0,
    }),
    [onChange, workflowId],
  );
  const [shown, setShown] = useState<ShownSteps | null>(null);

  useEffect(() => {
    if (!workflow) {
      const message = `The rule system no longer offers the workflow ${workflowId}.`;
      onState({ kind: 'failed', view, message });
    } else if (shown && requestedStep === shown.step && shown.emptySteps.includes(shown.step)) {
      const message = `The workflow ${workflowId} hides the step ${requestedStep}, it offers nothing.`;
      onState({ kind: 'failed', view, message });
    } else if (shown?.isLoaded) {
      const { step, steps } = shown;
      onState({ kind: 'shown', view, tabs: [], workflow: { id: workflowId, step, steps: [...steps] } });
    } else {
      onState({ kind: 'calculating', view });
    }
  }, [onState, requestedStep, shown, view, workflow, workflowId]);

  if (!workflow) {
    return null;
  }
  return (
    <StepInputsProvider value={inputs}>
      <WorkflowRunner
        key={workflow.id}
        saving={saving}
        onStepsShown={setShown}
        workflow={workflow}
        pack={pack}
        pluginId={pluginId}
        name={played.name}
        savedStepId={open.step}
        character={open.character}
        finished={before}
      />
    </StepInputsProvider>
  );
}
