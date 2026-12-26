import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { BookScopeContext, useBookScope } from '../../compendium/book-scope';
import { CompendiumPeekContext, useCompendiumPeek } from '../../compendium/compendium-peek-context';
import { type DetailsScope, EntryPeekContext, type PeekOptions, useEntryPeek } from '../../links/entry-peek-context';
import type { EntryRef } from '../../links/entry-ref';
import { LinkIndexContext, useLinkIndex } from '../../links/link-index-context';
import { LinkKind } from '../../links/link-kind';
import { LinkScope, useLinkRules } from '../../links/link-scope';
import { RuleEntriesContext, useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';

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

function useScopeHere(campaignId: string | null): DetailsScope {
  const books = useBookScope();
  const ruleEntries = useRuleEntries();
  const linkIndex = useLinkIndex();
  const { scope: linkScope } = useLinkRules();

  return useMemo(
    () => ({ campaignId, books, ruleEntries, linkIndex, linkScope }),
    [campaignId, books, ruleEntries, linkIndex, linkScope],
  );
}

export function PassDetailsScope({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const scope = useScopeHere(campaignId);
  const openEntry = useEntryPeek()?.open;
  const openCompendium = useCompendiumPeek()?.open;
  const entryPeek = useMemo(
    () =>
      openEntry
        ? {
            open: (reference: EntryRef, options?: PeekOptions) =>
              openEntry(reference, reference.kind === LinkKind.Compendium ? { scope, ...options } : options),
          }
        : null,
    [openEntry, scope],
  );
  const compendiumPeek = useMemo(
    () =>
      openCompendium
        ? { campaignId, open: (id: string, options?: PeekOptions) => openCompendium(id, { scope, ...options }) }
        : null,
    [campaignId, openCompendium, scope],
  );

  return (
    <EntryPeekContext value={entryPeek}>
      <CompendiumPeekContext value={compendiumPeek}>{children}</CompendiumPeekContext>
    </EntryPeekContext>
  );
}

export function PublishDetailsScope({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const publish = useContext(PublishScopeContext);
  const scope = useScopeHere(campaignId);

  useEffect(() => {
    publish(() => scope);
    return () => publish((current) => (current === scope ? null : current));
  }, [publish, scope]);

  return <CampaignPeek campaignId={campaignId}>{children}</CampaignPeek>;
}

type ScopedDetailsProps = {
  opened: DetailsScope | undefined;
  campaignId: string | null;
  children: (campaignId: string | null) => ReactNode;
};

export function ScopedDetails({ opened, campaignId, children }: ScopedDetailsProps) {
  const published = useContext(DetailsScopeContext);
  const [lastPublished, setLastPublished] = useState(published);

  if (published && published !== lastPublished) {
    setLastPublished(published);
  }

  const scope = opened ?? lastPublished;
  const Peek = opened ? PassDetailsScope : CampaignPeek;

  if (!scope) {
    return children(campaignId);
  }

  return (
    <RuleEntriesContext value={scope.ruleEntries}>
      <BookScopeContext value={scope.books}>
        <LinkIndexContext value={scope.linkIndex}>
          <LinkScope scope={scope.linkScope}>
            <Peek campaignId={scope.campaignId}>{children(scope.campaignId)}</Peek>
          </LinkScope>
        </LinkIndexContext>
      </BookScopeContext>
    </RuleEntriesContext>
  );
}
