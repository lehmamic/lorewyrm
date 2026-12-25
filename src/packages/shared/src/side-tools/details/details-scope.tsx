import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { CompendiumPeekContext, useCompendiumPeek } from '../../compendium/compendium-peek-context';
import { OwnBooksContext, useIncludeOwnBooks } from '../../compendium/own-books-context';
import type { RuleEntries } from '../../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext, useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';

type DetailsScope = { campaignId: string | null; includeOwnBooks: boolean; ruleEntries: RuleEntries | null };

const DetailsScopeContext = createContext<DetailsScope | null>(null);
const PublishScopeContext = createContext<(change: (current: DetailsScope | null) => DetailsScope | null) => void>(
  () => undefined,
);

export function DetailsScopeProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<DetailsScope | null>(null);

  return (
    <PublishScopeContext value={setScope}>
      <DetailsScopeContext value={scope}>{children}</DetailsScopeContext>
    </PublishScopeContext>
  );
}

function CampaignPeek({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const open = useCompendiumPeek()?.open;
  const value = useMemo(() => (open ? { campaignId, open } : null), [campaignId, open]);

  return <CompendiumPeekContext value={value}>{children}</CompendiumPeekContext>;
}

export function PublishDetailsScope({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const publish = useContext(PublishScopeContext);
  const includeOwnBooks = useIncludeOwnBooks();
  const ruleEntries = useRuleEntries();
  const scope = useMemo(
    () => ({ campaignId, includeOwnBooks, ruleEntries }),
    [campaignId, includeOwnBooks, ruleEntries],
  );

  useEffect(() => {
    publish(() => scope);
    return () => publish((current) => (current === scope ? null : current));
  }, [publish, scope]);

  return <CampaignPeek campaignId={campaignId}>{children}</CampaignPeek>;
}

type ScopedDetailsProps = { campaignId: string | null; children: (campaignId: string | null) => ReactNode };

export function ScopedDetails({ campaignId, children }: ScopedDetailsProps) {
  const published = useContext(DetailsScopeContext);
  const [scope, setScope] = useState(published);

  if (published && published !== scope) {
    setScope(published);
  }
  if (!scope) {
    return children(campaignId);
  }

  return (
    <RuleEntriesContext value={scope.ruleEntries}>
      <OwnBooksContext value={scope.includeOwnBooks}>
        <CampaignPeek campaignId={scope.campaignId}>{children(scope.campaignId)}</CampaignPeek>
      </OwnBooksContext>
    </RuleEntriesContext>
  );
}
