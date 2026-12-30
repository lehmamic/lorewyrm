import { useCallback, useEffect, useState } from 'react';

import type { CharacterDraft, StepIssue, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import type { PackFind } from '../rule-engine/pack-find';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { purchasesOf } from './shop/purchases';
import { usePurchaseIssues } from './shop/use-purchase-issues';
import { useStepInputs } from './step-inputs';
import type { OptionsByStep } from './summary/use-options-by-step';
import { choicesOfStep } from './use-step-options';

// A step without an answer yet, or whose validation failed, is missing.
export type IssuesByStep = Readonly<Record<string, StepIssue[] | undefined>>;

export function useStepIssues(
  pluginId: string,
  workflow: Workflow,
  steps: readonly WorkflowStep[],
  character: CharacterDraft,
  isLeft: (step: WorkflowStep) => boolean,
  finished: CharacterDraft | null,
  find: PackFind,
) {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const inputs = useStepInputs();
  const [checked, setChecked] = useState<{ issues: IssuesByStep; by: unknown }>({ issues: {}, by: null });
  const key = steps.map(({ id }) => id).join(' ');
  const leftKey = steps.flatMap((step) => (isLeft(step) ? [step.id] : [])).join(' ');
  const shopIssuesOf = usePurchaseIssues(pluginId, workflow, character, finished, find);

  const validate = useCallback(
    async (step: string, stepIds: readonly string[], isAhead = false) => {
      const found = await host.validateStep(
        pluginId,
        { workflow: workflow.id, step, character, ...inputs },
        { locale, entries, ...(isAhead && { isAhead }) },
      );
      return [...found, ...(await shopIssuesOf(step, stepIds))];
    },
    [character, entries, host, inputs, locale, pluginId, shopIssuesOf, workflow.id],
  );

  useEffect(() => {
    let active = true;
    const leftSteps = leftKey.split(' ');
    const stepIds = key.split(' ').filter(Boolean);
    const checkAll = async () => {
      const found: Record<string, StepIssue[] | undefined> = {};
      for (const step of stepIds) {
        if (!active) {
          return;
        }
        found[step] = await validate(step, stepIds, !leftSteps.includes(step)).catch(() => undefined);
      }
      if (active) {
        setChecked({ issues: found, by: validate });
      }
    };
    void checkAll();
    return () => {
      active = false;
    };
  }, [key, leftKey, validate]);

  // Rejects when a step cannot be checked.
  const check = async (stepIds: readonly string[]): Promise<StepIssue[]> => {
    const found: Record<string, StepIssue[]> = {};
    for (const step of stepIds) {
      found[step] = await validate(step, stepIds);
    }
    setChecked({ issues: found, by: validate });
    return Object.values(found).flat();
  };

  // The issues of a former character stay until all steps are checked again.
  return { issues: checked.issues, isCurrent: checked.by === validate, check };
}

export function emptyStepIds(
  workflow: Workflow,
  options: OptionsByStep | null,
  character: CharacterDraft,
  find: PackFind,
): string[] {
  const isEmpty = (step: WorkflowStep) => {
    const loaded = options?.[step.id];
    return (
      loaded !== undefined &&
      !loaded.hasFailed &&
      !loaded.options.gains?.length &&
      !loaded.options.shop &&
      !(step.kind === 'equipment' && purchasesOf(character).length > 0) &&
      choicesOfStep(workflow, step, loaded.options, character, find).length === 0
    );
  };
  return workflow.steps.filter((step) => step.hideEmpty && isEmpty(step)).map(({ id }) => id);
}
