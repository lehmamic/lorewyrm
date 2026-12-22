import { type ReactNode, useMemo } from 'react';
import { useRelayEnvironment } from 'react-relay';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { createRuleEntries } from './create-rule-entries';
import { loadRuleEntries, loadRuleEntriesByIds } from './load-rule-entries';
import { RuleEntriesContext } from './rule-entries-context';

type RuleEntriesProviderProps = {
  systemId: string;
  campaignId: string | null;
  onlyAssigned?: boolean;
  pack: PluginPack;
  children: ReactNode;
};

export function RuleEntriesProvider({
  systemId,
  campaignId,
  onlyAssigned = false,
  pack,
  children,
}: RuleEntriesProviderProps) {
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const entries = useMemo(() => {
    const scope = { systemId, campaignId, onlyAssigned, locale };
    return createRuleEntries(pack, {
      byFilter: (filter) => loadRuleEntries(environment, scope, filter),
      byIds: (ids) => loadRuleEntriesByIds(environment, scope, ids),
    });
  }, [campaignId, environment, locale, onlyAssigned, pack, systemId]);

  return <RuleEntriesContext value={entries}>{children}</RuleEntriesContext>;
}
