import { type ReactNode, useMemo } from 'react';
import { useRelayEnvironment } from 'react-relay';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { createRuleEntries } from './create-rule-entries';
import { loadRuleEntries, loadRuleEntriesByIds } from './load-rule-entries';
import { RuleEntriesContext } from './rule-entries-context';
import type { ReplacedEntry } from './rule-entry';

type RuleEntriesProviderProps = {
  systemId: string;
  campaignId: string | null;
  onlyAssigned?: boolean;
  onlyUnlocked?: boolean;
  pack: PluginPack;
  replacedEntries: readonly ReplacedEntry[];
  children: ReactNode;
};

export function RuleEntriesProvider({
  systemId,
  campaignId,
  onlyAssigned = false,
  onlyUnlocked = false,
  pack,
  replacedEntries,
  children,
}: RuleEntriesProviderProps) {
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const replacedKey = JSON.stringify(replacedEntries.map(({ from, to }) => [from, to]));
  const entries = useMemo(() => {
    const scope = { systemId, campaignId, onlyAssigned, onlyUnlocked, locale };
    const replaced = new Map(JSON.parse(replacedKey) as [string, string][]);
    return createRuleEntries(
      pack,
      {
        byFilter: (filter) => loadRuleEntries(environment, scope, filter),
        byIds: (ids) => loadRuleEntriesByIds(environment, scope, ids),
      },
      replaced,
    );
  }, [campaignId, environment, locale, onlyAssigned, onlyUnlocked, pack, replacedKey, systemId]);

  return <RuleEntriesContext value={entries}>{children}</RuleEntriesContext>;
}
