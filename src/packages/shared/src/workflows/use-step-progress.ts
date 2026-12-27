import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { type CharacterDraft, type FindEntry, type StepIssue, type Workflow } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import { missingNameCode } from './issues';
import type { OpenPoint } from './open-points';
import { originOfChoice } from './origin-of-choice';
import { useStepIssues } from './use-step-checks';
import { isPluginStep, nameStepId, type ShownStep } from './visible-steps';

type Progress = {
  pluginId: string;
  workflow: Workflow;
  steps: readonly ShownStep[];
  step: ShownStep;
  name: string;
  character: CharacterDraft;
  find: FindEntry;
};

// How far the player came and what is still open there.
export function useStepProgress({ pluginId, workflow, steps, step, name, character, find }: Progress) {
  const { t } = useLingui();
  const localize = useLocalize();
  // The name step of the app comes before every step of the plugin.
  const positionOf = (stepId: string) =>
    stepId === nameStepId ? -1 : workflow.steps.findIndex(({ id }) => id === stepId);
  const [furthest, setFurthest] = useState(() => positionOf(step.id));
  const [finishAttempt, setFinishAttempt] = useState(0);
  const pluginSteps = steps.filter(isPluginStep);

  const isSeen = ({ id }: ShownStep) => positionOf(id) <= furthest;
  const isPassed = (candidate: ShownStep) =>
    candidate.id === step.id ? positionOf(candidate.id) < furthest || finishAttempt > 0 : isSeen(candidate);
  const { issues, check } = useStepIssues(
    pluginId,
    workflow,
    pluginSteps.filter((candidate) => isPassed(candidate)),
    character,
  );
  const missingName: StepIssue[] =
    workflow.kind !== 'create' || name.trim()
      ? []
      : [{ code: missingNameCode, message: t`Give the character a name to finish.` }];
  const issuesOf = (candidate: ShownStep): readonly StepIssue[] => {
    if (!isPassed(candidate)) {
      return [];
    }
    return isPluginStep(candidate) ? (issues[candidate.id] ?? []) : missingName;
  };

  const reach = (stepId: string) => {
    setFinishAttempt(0);
    setFurthest((known) => Math.max(known, positionOf(stepId)));
  };

  const isComplete = async () => {
    const found = await check(pluginSteps.map(({ id }) => id));
    const isOpen = missingName.length > 0 || Object.values(found).some((open) => open.length > 0);
    if (isOpen) {
      setFinishAttempt((count) => count + 1);
    }
    return !isOpen;
  };

  const withOrigin = (message: string, choice: string) => {
    const origin = originOfChoice(choice, find);
    return origin ? `${message} (${localize(origin.name)})` : message;
  };

  const openPoints = (open: (stepId: string) => void): OpenPoint[] => [
    ...missingName.map(({ message }) => ({
      id: missingNameCode,
      stepLabel: t`Name`,
      message,
      open: () => open(nameStepId),
    })),
    ...pluginSteps.flatMap((candidate) =>
      (issues[candidate.id] ?? []).map(({ message, choice }, position, all) => ({
        id: `${candidate.id}-${position}`,
        stepLabel: localize(candidate.label),
        message:
          choice && all.filter((other) => other.message === message).length > 1 ? withOrigin(message, choice) : message,
        open: () => open(candidate.id),
      })),
    ),
  ];

  return { isSeen, issuesOf, reach, isComplete, openPoints, finishAttempt };
}
