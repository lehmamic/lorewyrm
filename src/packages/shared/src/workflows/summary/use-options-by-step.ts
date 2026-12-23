import { useEffect, useState } from 'react';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { usePluginHost } from '../../rule-engine/plugin-host-context';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import type { StepOptionsState } from '../use-step-options';

export type OptionsByStep = Record<string, StepOptionsState>;

export function useOptionsByStep(
  pluginId: string,
  workflowId: string,
  stepIds: readonly string[],
  character: CharacterDraft,
): OptionsByStep | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [result, setResult] = useState<OptionsByStep | null>(null);
  const key = stepIds.join(' ');

  useEffect(() => {
    let active = true;
    const load = async (step: string): Promise<[string, StepOptionsState]> => {
      try {
        const options = await host.options(pluginId, { workflow: workflowId, step, character }, { locale, entries });
        return [step, { options, hasFailed: false }];
      } catch {
        return [step, { options: {}, hasFailed: true }];
      }
    };
    void Promise.all(key.split(' ').filter(Boolean).map(load)).then(
      (loaded) => active && setResult(Object.fromEntries(loaded)),
    );
    return () => {
      active = false;
    };
  }, [character, entries, host, key, locale, pluginId, workflowId]);

  return result && stepIds.every((id) => result[id]) ? result : null;
}
