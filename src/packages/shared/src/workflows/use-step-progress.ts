import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import type { CharacterDraft, StepIssue, Workflow } from '@lorewyrm/plugin-api';

import type { PackFind } from '../rule-engine/pack-find';
import { useLocalize } from '../rule-engine/use-localize';
import { missingNameCode } from './issues';
import { onePerList } from './joined-issues';
import type { OpenPoint } from './open-points';
import { originOfChoice } from './origin-of-choice';
import { isShopIssue } from './shop/purchase-issues';
import { useStepIssues } from './use-step-checks';
import { isPluginStep, nameStepId, type ShownStep } from './visible-steps';

type Progress = {
  pluginId: string;
  workflow: Workflow;
  steps: readonly ShownStep[];
  step: ShownStep;
  name: string;
  character: CharacterDraft;
  find: PackFind;
  listKeys?: ReadonlyMap<string, string>;
  // The finished character the workflow changes, none while it is created.
  finished?: CharacterDraft | null;
};

export type Readiness = 'complete' | 'open' | 'unknown';

export function useStepProgress({
  pluginId,
  workflow,
  steps,
  step,
  name,
  character,
  find,
  listKeys = new Map(),
  finished = null,
}: Progress) {
  const { t } = useLingui();
  const localize = useLocalize();
  const positionOf = (stepId: string) =>
    stepId === nameStepId ? -1 : workflow.steps.findIndex(({ id }) => id === stepId);
  const everyStepId = [nameStepId, ...workflow.steps.map(({ id }) => id)];
  // A draft that opens again has left what stands before its step.
  const [left, setLeft] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        step.id === steps.at(-1)?.id ? everyStepId : everyStepId.filter((id) => positionOf(id) < positionOf(step.id)),
      ),
  );
  const [finishAttempt, setFinishAttempt] = useState(0);
  const pluginSteps = steps.filter(isPluginStep);

  const isLeft = ({ id }: ShownStep) => left.has(id) || finishAttempt > 0;
  const { issues, isCurrent, check } = useStepIssues(
    pluginId,
    workflow,
    pluginSteps,
    character,
    isLeft,
    finished,
    find,
  );
  const missingName: StepIssue[] =
    workflow.kind !== 'create' || name.trim()
      ? []
      : [{ code: missingNameCode, message: t`Give the character a name to finish.` }];
  const openIssuesOf = (candidate: ShownStep): readonly StepIssue[] =>
    isPluginStep(candidate) ? (issues[candidate.id] ?? []) : missingName;
  const issuesOf = (candidate: ShownStep): readonly StepIssue[] => (isLeft(candidate) ? openIssuesOf(candidate) : []);
  const isChecked = (candidate: ShownStep) => !isPluginStep(candidate) || issues[candidate.id] !== undefined;
  const countOf = (found: readonly StepIssue[]) =>
    new Set(found.map(({ choice, value, code }) => (choice && listKeys.get(choice)) ?? choice ?? value ?? code)).size;
  const openCountOf = (candidate: ShownStep): number => {
    const open = openIssuesOf(candidate);
    return countOf(candidate.kind === 'review' ? open.filter(isShopIssue) : open);
  };

  const reach = (stepId: string) => {
    setFinishAttempt(0);
    const passed = stepId === steps.at(-1)?.id ? everyStepId : [step.id];
    setLeft((known) => new Set([...known, ...passed]));
  };

  const isComplete = async () => {
    const found = await check(pluginSteps.map(({ id }) => id));
    const isOpen = missingName.length > 0 || found.length > 0;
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
    ...(missingName.length > 0
      ? [
          {
            id: nameStepId,
            stepLabel: t`Name`,
            count: countOf(missingName),
            messages: missingName.map(({ message }) => message),
            open: () => open(nameStepId),
          },
        ]
      : []),
    ...pluginSteps.filter(isLeft).flatMap((candidate) => {
      const found = onePerList(issues[candidate.id] ?? [], listKeys);
      return found.length === 0
        ? []
        : [
            {
              id: candidate.id,
              stepLabel: localize(candidate.label),
              count: countOf(found),
              // The shop section of the current step names its own.
              messages: found
                .filter((issue) => candidate.id !== step.id || !isShopIssue(issue))
                .map(({ message, choice }) =>
                  choice && found.filter((other) => other.message === message).length > 1
                    ? withOrigin(message, choice)
                    : message,
                ),
              open: () => open(candidate.id),
            },
          ];
    }),
  ];

  const hasOpenPoints = missingName.length > 0 || pluginSteps.some(({ id }) => (issues[id]?.length ?? 0) > 0);
  // Unknown while a step is not checked yet for this character or cannot be checked.
  const isKnown = isCurrent && pluginSteps.every(isChecked);
  const readiness: Readiness = !isKnown ? 'unknown' : hasOpenPoints ? 'open' : 'complete';

  return {
    isLeft,
    isChecked,
    issuesOf,
    openIssuesOf,
    openCountOf,
    reach,
    isComplete,
    openPoints,
    readiness,
    finishAttempt,
  };
}
