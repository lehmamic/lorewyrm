import { useEffect, useState } from 'react';

import type { CharacterDraft, ChoiceState, PluginPack, StepOptions } from '@lorewyrm/plugin-api';

import { type OfferedChoice, offeredChoices } from '../features/offered-choices';
import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../rule-engine/use-find-entry';
import type { StepInputs } from '../workflows/step-inputs';
import { visibleSteps } from '../workflows/visible-steps';

export function marksChoices(api: string): boolean {
  const [major = 0, minor = 0] = api.split('.').map(Number);
  return major > 1 || (major === 1 && minor >= 23);
}

export type Offered = { choices: readonly OfferedChoice[]; states: Readonly<Record<string, ChoiceState>> };

const nothing: Offered = { choices: [], states: {} };

type OfferedChoicesRequest = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft | null;
  inputs: StepInputs;
};

export function useOfferedChoices({ pack, pluginId, character, inputs }: OfferedChoicesRequest): Offered | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const find = useFindEntry(pack);
  const [offered, setOffered] = useState<Offered | null>(null);

  useEffect(() => {
    const workflow = pack.workflows?.find(({ kind }) => kind === 'create');
    if (!character || !workflow) {
      return;
    }
    let active = true;
    const load = async (): Promise<Offered> => {
      const optionsOfSteps = new Map<string, StepOptions>();
      for (const step of visibleSteps(workflow, character)) {
        const request = { workflow: workflow.id, step: step.id, character, ...inputs };
        optionsOfSteps.set(step.id, await host.options(pluginId, request, { locale, entries }));
      }
      return {
        choices: offeredChoices(workflow, character, find, optionsOfSteps),
        states: Object.assign({}, ...[...optionsOfSteps.values()].map(({ states }) => states)) as Offered['states'],
      };
    };
    load().then(
      (loaded) => active && setOffered(loaded),
      () => active && setOffered(nothing),
    );
    return () => {
      active = false;
    };
  }, [character, entries, find, host, inputs, locale, pack, pluginId]);

  return character ? offered : null;
}
