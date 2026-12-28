import { useCallback, useEffect, useState } from 'react';

import type { CharacterDraft, FindEntry, StepIssue, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useStepInputs } from './step-inputs';
import type { OptionsByStep } from './summary/use-options-by-step';
import { choicesOfStep } from './use-step-options';

export type IssuesByStep = Record<string, StepIssue[]>;

export function useStepIssues(
  pluginId: string,
  workflow: Workflow,
  steps: readonly WorkflowStep[],
  character: CharacterDraft,
) {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const inputs = useStepInputs();
  const [issues, setIssues] = useState<IssuesByStep>({});
  const key = steps.map(({ id }) => id).join(' ');

  const check = useCallback(
    async (stepIds: readonly string[], isCurrent: () => boolean = () => true) => {
      const found: IssuesByStep = {};
      for (const step of stepIds) {
        if (isCurrent()) {
          found[step] = await host.validateStep(
            pluginId,
            { workflow: workflow.id, step, character, ...inputs },
            { locale, entries },
          );
        }
      }
      if (isCurrent()) {
        setIssues((known) => ({ ...known, ...found }));
      }
      return found;
    },
    [character, entries, host, inputs, locale, pluginId, workflow.id],
  );

  useEffect(() => {
    let active = true;
    if (key !== '') {
      check(key.split(' '), () => active).catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [check, key]);

  return { issues, check };
}

export function emptyStepIds(
  workflow: Workflow,
  options: OptionsByStep | null,
  character: CharacterDraft,
  find: FindEntry,
): string[] {
  const isEmpty = (step: WorkflowStep) => {
    const loaded = options?.[step.id];
    return (
      loaded !== undefined &&
      !loaded.hasFailed &&
      !loaded.options.gains?.length &&
      choicesOfStep(workflow, step, loaded.options, character, find).length === 0
    );
  };
  return workflow.steps.filter((step) => step.hideEmpty && isEmpty(step)).map(({ id }) => id);
}
