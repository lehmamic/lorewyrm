import { useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useRef } from 'react';

import type { CharacterDraft, FindEntry, Workflow } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { usePluginHost } from '../../rule-engine/plugin-host-context';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../../rule-engine/use-localize';
import { useStepInputs } from '../step-inputs';
import { purchaseIssues } from './purchase-issues';
import { moneyText } from './shop-text';

export function usePurchaseIssues(
  pluginId: string,
  workflow: Workflow,
  character: CharacterDraft,
  finished: CharacterDraft | null,
  find: FindEntry,
) {
  const { t } = useLingui();
  const localize = useLocalize();
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries();
  const inputs = useStepInputs();
  // A caller may make a new finder on every render, the check must stay the same for one character.
  const findRef = useRef(find);
  useEffect(() => {
    findRef.current = find;
  }, [find]);

  return useCallback(
    (stepId: string) =>
      purchaseIssues(
        {
          workflow,
          stepId,
          character,
          finished,
          shopOf: async (step, of) => {
            const request = { workflow: workflow.id, step, character: of, ...inputs };
            const options = await host.options(pluginId, request, { locale, entries: entries ?? undefined });
            return options.shop;
          },
          resolve: async (ids) => {
            const found = await entries?.resolve(ids);
            return found ? (id) => found[id] ?? null : findRef.current;
          },
        },
        {
          short: (shop, missing) => {
            const amount = moneyText(shop, missing, localize);
            return t`The purchases cost ${amount} more than the money of the character. Give something back.`;
          },
          notSold: (of, bundle) => {
            const known = typeof of === 'string' ? of : localize(of);
            const name = bundle === undefined ? known : `${known}, ${bundle}`;
            return t`${name} is not sold in this shop. Give it back.`;
          },
          closed: () => t`There is no shop here, so purchases cannot change. Give back what you bought since.`,
        },
      ),
    [character, entries, finished, host, inputs, locale, localize, pluginId, t, workflow],
  );
}
