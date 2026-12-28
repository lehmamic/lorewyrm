import { createContext, useContext, useMemo } from 'react';

import { type KeptChoices, pickedIds, type PluginPack, type StepRequest } from '@lorewyrm/plugin-api';

export type StepInputs = Pick<StepRequest, 'ruleOptions' | 'kept'>;

export type RuleOptionSettings = readonly { readonly optionId: string; readonly isEnabled: boolean }[];

const noInputs: StepInputs = {};
const nothingKept: readonly string[] = [];

const StepInputsContext = createContext<StepInputs>(noInputs);

export const StepInputsProvider = StepInputsContext.Provider;

export function useStepInputs(): StepInputs {
  return useContext(StepInputsContext);
}

export function useStepInputsOf(
  pack: PluginPack,
  settings: RuleOptionSettings,
  kept: string | null | undefined,
): StepInputs {
  return useMemo(() => {
    const keptInput = kept ? { kept: JSON.parse(kept) as KeptChoices } : noInputs;
    if (!pack.ruleOptions) {
      return keptInput;
    }
    const set = new Map(settings.map(({ optionId, isEnabled }) => [optionId, isEnabled]));
    return {
      ruleOptions: Object.fromEntries(
        pack.ruleOptions.map((option) => [option.id, set.get(option.id) ?? option.default]),
      ),
      ...keptInput,
    };
  }, [kept, pack, settings]);
}

export function useKeptPicks(): (choiceKey: string | null) => readonly string[] {
  const { kept } = useStepInputs();

  return (choiceKey) => {
    if (!kept) {
      return nothingKept;
    }
    return choiceKey === null ? kept.entries : pickedIds(kept.choices[choiceKey]);
  };
}
