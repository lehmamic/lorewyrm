import { useEffect, useState } from 'react';

import {
  type CharacterDraft,
  type FindEntry,
  type PluginPack,
  type StepOptions,
  type Workflow,
  type WorkflowStep,
} from '@lorewyrm/plugin-api';

import type { ChangeableChoice } from '../character-sheet/choice-changes-context';
import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../rule-engine/use-find-entry';
import type { StepInputs } from '../workflows/step-inputs';
import { choicesOfStep } from '../workflows/use-step-options';
import { visibleSteps } from '../workflows/visible-steps';

const none: readonly ChangeableChoice[] = [];

export function marksChoices(api: string): boolean {
  const [major = 0, minor = 0] = api.split('.').map(Number);
  return major > 1 || (major === 1 && minor >= 22);
}

function offeredChoices(
  workflow: Workflow,
  step: WorkflowStep,
  options: StepOptions,
  character: CharacterDraft,
  find: FindEntry,
) {
  const isFallbackShown = step.kind === 'choices';
  return options.choices || step.choices || isFallbackShown
    ? choicesOfStep(workflow, step, options, character, find)
    : [];
}

type ChangeableChoicesRequest = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft | null;
  inputs: StepInputs;
};

export function useChangeableChoices({
  pack,
  pluginId,
  character,
  inputs,
}: ChangeableChoicesRequest): readonly ChangeableChoice[] {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const find = useFindEntry(pack);
  const [choices, setChoices] = useState<readonly ChangeableChoice[]>(none);

  useEffect(() => {
    const workflow = pack.workflows?.find(({ kind }) => kind === 'create');
    if (!character || !workflow) {
      return;
    }
    let active = true;
    const load = async () => {
      const found = new Map<string, ChangeableChoice>();
      const seen = new Set<string>();
      for (const step of visibleSteps(workflow, character)) {
        const options = await host.options(
          pluginId,
          { workflow: workflow.id, step: step.id, character, ...inputs },
          { locale, entries },
        );
        for (const { key, choice } of offeredChoices(workflow, step, options, character, find)) {
          if (seen.has(key)) {
            continue;
          }
          seen.add(key);
          if (choice.type === 'pick' && choice.changeAt && character.choices[key]) {
            const rests = (pack.sheet?.rests ?? []).filter(({ id }) => choice.changeAt!.includes(id));
            found.set(key, { key, choice, step, rests });
          }
        }
      }
      return [...found.values()];
    };
    load().then(
      (loaded) => active && setChoices(loaded),
      () => active && setChoices(none),
    );
    return () => {
      active = false;
    };
  }, [character, entries, find, host, inputs, locale, pack, pluginId]);

  return character ? choices : none;
}
