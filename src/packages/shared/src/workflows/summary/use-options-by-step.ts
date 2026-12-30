import { useEffect, useState } from 'react';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { usePluginHost } from '../../rule-engine/plugin-host-context';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useStepInputs } from '../step-inputs';
import type { StepOptionsState } from '../use-step-options';

export type OptionsByStep = Record<string, StepOptionsState>;

export function loadedSteps(options: OptionsByStep | null, stepIds: readonly string[]): OptionsByStep | null {
  return options && stepIds.every((id) => options[id]) ? options : null;
}

// The last answer, it may still miss a step that has just appeared.
export function useOptionsByStep(
  pluginId: string,
  workflowId: string,
  stepIds: readonly string[],
  character: CharacterDraft,
): { byStep: OptionsByStep | null; isCurrent: boolean } {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const inputs = useStepInputs();
  const [result, setResult] = useState<{ byStep: OptionsByStep; character: CharacterDraft } | null>(null);
  const key = stepIds.join(' ');

  useEffect(() => {
    let active = true;
    const load = async (step: string): Promise<[string, StepOptionsState]> => {
      try {
        const options = await host.options(
          pluginId,
          { workflow: workflowId, step, character, ...inputs },
          { locale, entries, isAhead: true },
        );
        return [step, { options, hasFailed: false }];
      } catch {
        return [step, { options: {}, hasFailed: true }];
      }
    };
    void Promise.all(key.split(' ').filter(Boolean).map(load)).then(
      (loaded) => active && setResult({ byStep: Object.fromEntries(loaded), character }),
    );
    return () => {
      active = false;
    };
  }, [character, entries, host, inputs, key, locale, pluginId, workflowId]);

  return { byStep: result?.byStep ?? null, isCurrent: result?.character === character };
}
