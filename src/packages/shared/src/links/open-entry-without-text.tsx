import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Spinner } from '@lorewyrm/design-system';

import { EntryFacts } from '../compendium/entry-facts';
import { useMarkTermLists } from '../compendium/use-term-lists';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useAnsweredOptionDescriptions } from '../rule-engine/use-option-descriptions';
import { LinkKind } from './link-kind';
import { LinkScope } from './link-scope';
import { PluginText } from './plugin-text';
import { SummaryText } from './summary-text';

type OpenEntryWithoutTextProps = { id: string; maximumFacts?: number; fallback?: ReactNode };

function PluginDescription({ id, pluginId, maximumFacts, fallback }: OpenEntryWithoutTextProps & { pluginId: string }) {
  const { t } = useLingui();
  const descriptions = useAnsweredOptionDescriptions(pluginId, [id]);
  const markTermLists = useMarkTermLists();
  const ruleEntries = useRuleEntries();
  const { subtitle, facts = [] } = descriptions?.[id] ?? {};

  if (!descriptions) {
    return <Spinner label={t`Loading`} />;
  }
  if (!subtitle && facts.length === 0) {
    return fallback;
  }
  const type = ruleEntries?.find(id)?.entry.type ?? '';
  const shown = facts.slice(0, maximumFacts).map(({ label, text }) => ({ label, value: text }));

  return (
    <LinkScope self={{ kind: LinkKind.Compendium, id }}>
      {subtitle && (
        <SummaryText>
          <PluginText isTermList>{subtitle}</PluginText>
        </SummaryText>
      )}
      <EntryFacts facts={markTermLists(type, ruleEntries?.pack.entryViews?.[type], shown)} />
    </LinkScope>
  );
}

export function OpenEntryWithoutText({
  id,
  maximumFacts,
  fallback = <SummaryText>{null}</SummaryText>,
}: OpenEntryWithoutTextProps) {
  const ruleEntries = useRuleEntries();
  const pluginId = ruleEntries?.pluginId;
  const currentId = ruleEntries?.find(id)?.entry.id ?? id;

  return pluginId ? (
    <PluginDescription
      key={currentId}
      id={currentId}
      pluginId={pluginId}
      maximumFacts={maximumFacts}
      fallback={fallback}
    />
  ) : (
    fallback
  );
}
