import { useCallback, useEffect, useState } from 'react';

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

type OfferedChoices = {
  offered: Offered | null;
  failure: { error: unknown } | null;
  load: (character: CharacterDraft) => Promise<Offered>;
};

type OfferedChoicesRequest = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft | null;
  inputs: StepInputs;
};

export function useOfferedChoices({ pack, pluginId, character, inputs }: OfferedChoicesRequest): OfferedChoices {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const find = useFindEntry(pack);
  const [offered, setOffered] = useState<Offered | null>(null);
  const [failure, setFailure] = useState<OfferedChoices['failure']>(null);
  const workflow = pack.workflows?.find(({ kind }) => kind === 'create');

  const load = useCallback(
    async (made: CharacterDraft): Promise<Offered> => {
      if (!workflow) {
        return { choices: [], states: {} };
      }
      const optionsOfSteps = new Map<string, StepOptions>();
      for (const step of visibleSteps(workflow, made)) {
        const request = { workflow: workflow.id, step: step.id, character: made, ...inputs };
        optionsOfSteps.set(step.id, await host.options(pluginId, request, { locale, entries }));
      }
      return {
        choices: offeredChoices(workflow, made, find, optionsOfSteps),
        states: Object.assign({}, ...[...optionsOfSteps.values()].map(({ states }) => states)) as Offered['states'],
      };
    },
    [entries, find, host, inputs, locale, pluginId, workflow],
  );

  useEffect(() => {
    if (!character || !workflow) {
      return;
    }
    let active = true;
    load(character).then(
      (loaded) => {
        if (active) {
          setOffered(loaded);
          setFailure(null);
        }
      },
      (error: unknown) => {
        if (active) {
          setFailure({ error });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [character, load, workflow]);

  return { offered: character ? offered : null, failure: character ? failure : null, load };
}
