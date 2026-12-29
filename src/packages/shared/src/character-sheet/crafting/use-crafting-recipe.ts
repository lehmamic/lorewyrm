import { useEffect, useState } from 'react';

import type { CharacterDraft, CraftingRecipe, CraftingRecipes } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { usePluginHost } from '../../rule-engine/plugin-host-context';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { OfferStatus } from '../../rule-engine/rule-entries/use-offered-entries';

type Answer = { entryId: string; recipes: CraftingRecipes | null };

export type AskedRecipe = {
  status: OfferStatus;
  // Null when ready: the rules offer no way to make the entry.
  recipe: CraftingRecipe | null;
  retry: () => void;
};

export function useCraftingRecipe(pluginId: string, character: CharacterDraft, entryId: string | null): AskedRecipe {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (entryId === null) {
      return;
    }
    let active = true;
    host.crafting(pluginId, { character, entries: [entryId] }, { locale, entries }).then(
      (recipes) => active && setAnswer({ entryId, recipes }),
      () => active && setAnswer({ entryId, recipes: null }),
    );
    return () => {
      active = false;
    };
  }, [attempt, character, entries, entryId, host, locale, pluginId]);

  // Why: a change of the character asks again, the former answer for this entry stays meanwhile.
  const current = answer?.entryId === entryId ? answer : null;
  const status = !current ? OfferStatus.Loading : current.recipes ? OfferStatus.Ready : OfferStatus.Failed;
  const recipe = (entryId !== null && current?.recipes?.[entryId]) || null;

  const retry = () => {
    setAnswer(null);
    setAttempt((former) => former + 1);
  };

  return { status, recipe, retry };
}
