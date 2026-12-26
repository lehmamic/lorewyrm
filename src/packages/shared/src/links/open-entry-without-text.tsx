import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Spinner } from '@lorewyrm/design-system';

import { EntryFacts } from '../compendium/entry-facts';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useAnsweredOptionDescriptions } from '../rule-engine/use-option-descriptions';
import { SummaryText } from './summary-text';

type OpenEntryWithoutTextProps = { id: string; maximumFacts?: number; fallback?: ReactNode };

function PluginDescription({ id, pluginId, maximumFacts, fallback }: OpenEntryWithoutTextProps & { pluginId: string }) {
  const { t } = useLingui();
  const descriptions = useAnsweredOptionDescriptions(pluginId, [id]);
  const { subtitle, facts = [] } = descriptions?.[id] ?? {};

  if (!descriptions) {
    return <Spinner label={t`Loading`} />;
  }
  if (!subtitle && facts.length === 0) {
    return fallback;
  }
  return (
    <>
      {subtitle && <SummaryText>{subtitle}</SummaryText>}
      <EntryFacts facts={facts.slice(0, maximumFacts).map(({ label, text }) => ({ label, value: text }))} />
    </>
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
