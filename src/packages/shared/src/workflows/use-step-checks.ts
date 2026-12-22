import { useCallback, useEffect, useState } from 'react';

import type { CharacterDraft, PluginPack, StepIssue, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../rule-engine/use-find-entry';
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
  const [issues, setIssues] = useState<IssuesByStep>({});
  const key = steps.map(({ id }) => id).join(' ');

  const check = useCallback(
    async (stepIds: readonly string[], isCurrent: () => boolean = () => true) => {
      const found: IssuesByStep = {};
      for (const step of stepIds) {
        if (isCurrent()) {
          found[step] = await host.validateStep(
            pluginId,
            { workflow: workflow.id, step, character },
            { locale, entries },
          );
        }
      }
      if (isCurrent()) {
        setIssues((known) => ({ ...known, ...found }));
      }
      return found;
    },
    [character, entries, host, locale, pluginId, workflow.id],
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

export function useEmptySteps(
  pluginId: string,
  workflow: Workflow,
  character: CharacterDraft,
  pack: PluginPack,
): readonly string[] {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const find = useFindEntry(pack);
  const [empty, setEmpty] = useState<readonly string[]>([]);

  useEffect(() => {
    let active = true;
    const isEmpty = async (step: WorkflowStep) => {
      const options = await host.options(
        pluginId,
        { workflow: workflow.id, step: step.id, character },
        { locale, entries },
      );
      return !options.gains?.length && choicesOfStep(workflow, step, options, character, find).length === 0;
    };
    const steps = workflow.steps.filter(({ hideEmpty }) => hideEmpty);
    Promise.all(steps.map(async (step) => ((await isEmpty(step)) ? [step.id] : []))).then(
      (found) => active && setEmpty(found.flat()),
      () => active && setEmpty([]),
    );
    return () => {
      active = false;
    };
  }, [character, entries, find, host, locale, pluginId, workflow]);

  return empty;
}
