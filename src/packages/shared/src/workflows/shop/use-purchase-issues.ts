import { useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useRef } from 'react';

import type { CharacterDraft, FindEntry, Workflow } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { usePluginHost } from '../../rule-engine/plugin-host-context';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../../rule-engine/use-localize';
import { useStepInputs } from '../step-inputs';
import { purchaseIssues } from './purchase-issues';
import { purchasesOf } from './purchases';
import { moneyText, offerName } from './shop-text';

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
    (stepId: string, shownStepIds: readonly string[]) =>
      purchaseIssues(
        {
          workflow,
          stepId,
          shownStepIds,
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
          notSold: (entryId, bundle) => {
            // Also of a locked book, whose entry the rules do not find.
            const entry = findRef.current(entryId);
            const name = offerName(entry ? localize(entry.name) : entryId, { bundle }, localize);
            return t`${name} is not sold in this shop. Give it back.`;
          },
          closed: () =>
            purchasesOf(finished).length > 0
              ? t`There is no shop, so purchases cannot change. Restore the earlier ones.`
              : t`There is no shop, so nothing can be bought. Give the purchases back.`,
        },
      ),
    [character, entries, finished, host, inputs, locale, localize, pluginId, t, workflow],
  );
}
