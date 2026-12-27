import type { ReactNode } from 'react';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { EntryTextLink } from '../compendium/compendium-entry-link.styled';
import { useCompendiumPeek } from '../compendium/compendium-peek-context';
import { entryTargetPath } from '../routing/app-path';
import { isPlainClick } from '../routing/is-plain-click';
import { canFollow } from './can-link';
import { EntryHoverCard } from './entry-hover-card';
import { useEntryPeek } from './entry-peek-context';
import type { EntryRef } from './entry-ref';
import { useLinkIndex } from './link-index-context';
import { LinkKind } from './link-kind';
import { useLinkRules } from './link-scope';
import type { LinkTarget } from './link-target';
import { useHasQuietLinks } from './quiet-links-context';

function useLinkTarget(reference: EntryRef): LinkTarget | null {
  const index = useLinkIndex();
  const rules = useLinkRules();
  const target = index?.find(reference) ?? null;

  return target && canFollow(target, rules) ? target : null;
}

export type EntryRefLinkProps = {
  reference: EntryRef;
  isQuiet?: boolean;
  children?: ReactNode;
};

export function EntryRefLink({ reference, isQuiet: isQuietHere = false, children }: EntryRefLinkProps) {
  const isQuiet = useHasQuietLinks() || isQuietHere;
  const index = useLinkIndex();
  const target = useLinkTarget(reference);
  const peek = useEntryPeek();
  const compendiumPeek = useCompendiumPeek();

  if (!target || !index) {
    return <>{children}</>;
  }

  const isOutsideCampaignOfPage = !index.campaignId || compendiumPeek?.campaignId !== index.campaignId;

  if (target.kind === LinkKind.Compendium && compendiumPeek && isOutsideCampaignOfPage) {
    return (
      <EntryHoverCard target={target} campaignId={compendiumPeek.campaignId}>
        <span>
          <CompendiumEntryLink entryId={target.id} isQuiet={isQuiet}>
            {children}
          </CompendiumEntryLink>
        </span>
      </EntryHoverCard>
    );
  }

  const path = entryTargetPath(target, index);

  if (!path || !peek) {
    return <>{children}</>;
  }

  return (
    <EntryHoverCard target={target} campaignId={index.campaignId}>
      <EntryTextLink
        to={path}
        data-quiet={isQuiet || undefined}
        onClick={(event) => {
          if (isPlainClick(event)) {
            event.preventDefault();
            peek.open(target);
          }
        }}
      >
        {children}
      </EntryTextLink>
    </EntryHoverCard>
  );
}

export function CompendiumTextLink({ entryId, children }: { entryId: string; children?: ReactNode }) {
  const index = useLinkIndex();
  const compendiumPeek = useCompendiumPeek();
  const target = useLinkTarget({ kind: LinkKind.Compendium, id: entryId });
  const isQuiet = useHasQuietLinks();
  const link = (
    <CompendiumEntryLink entryId={entryId} isQuiet={isQuiet}>
      {children}
    </CompendiumEntryLink>
  );
  const campaignId = compendiumPeek ? compendiumPeek.campaignId : (index?.campaignId ?? null);

  return target ? (
    <EntryHoverCard target={target} campaignId={campaignId}>
      <span>{link}</span>
    </EntryHoverCard>
  ) : (
    link
  );
}
