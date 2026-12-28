import { useState } from 'react';

import { type CharacterDraft, type PluginPack, type Shop, shopAccount } from '@lorewyrm/plugin-api';

import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { purchasesOf } from './purchases';
import { useSoldFind } from './use-sold-find';

// There is no account until every bought entry is loaded, its price could be missing or an older one.
export function useShopAccount(shop: Shop | undefined, pack: PluginPack, character: CharacterDraft) {
  const findSold = useSoldFind(pack);
  const [attempt, setAttempt] = useState(0);
  const status = useLoadRuleEntries(
    purchasesOf(character).map(({ id }) => id),
    attempt,
  );

  return {
    findSold,
    status,
    retry: () => setAttempt((current) => current + 1),
    account: shop && status === LoadStatus.Ready ? shopAccount(shop, character, findSold) : null,
  };
}
