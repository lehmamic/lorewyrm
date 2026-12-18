import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { entryTargetPath } from '../routing/app-path';
import { isPlainClick } from '../routing/is-plain-click';
import { canLink } from './can-link';
import { EntryHoverCard } from './entry-hover-card';
import { useEntryPeek } from './entry-peek-context';
import type { EntryRef } from './entry-ref';
import { useLinkIndex } from './link-index-context';
import { LinkKind } from './link-kind';
import { useLinkRules } from './link-scope';
import type { LinkTarget } from './link-target';

function useLinkTarget(reference: EntryRef): LinkTarget | null {
  const index = useLinkIndex();
  const rules = useLinkRules();
  const target = index?.find(reference) ?? null;

  return target && canLink(target, rules) ? target : null;
}

export type EntryRefLinkProps = {
  reference: EntryRef;
  isQuiet?: boolean;
  children?: ReactNode;
};

export function EntryRefLink({ reference, isQuiet = false, children }: EntryRefLinkProps) {
  const index = useLinkIndex();
  const target = useLinkTarget(reference);
  const peek = useEntryPeek();
  const path = target && index && entryTargetPath(target, index);

  if (!path || !peek) {
    return <>{children}</>;
  }

  return (
    <EntryHoverCard target={target} campaignId={index.campaignId}>
      <Link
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
      </Link>
    </EntryHoverCard>
  );
}

export function CompendiumTextLink({ entryId, children }: { entryId: string; children?: ReactNode }) {
  const campaignId = useLinkIndex()?.campaignId ?? null;
  const target = useLinkTarget({ kind: LinkKind.Compendium, id: entryId });
  const link = <CompendiumEntryLink entryId={entryId}>{children}</CompendiumEntryLink>;

  return target ? (
    <EntryHoverCard target={target} campaignId={campaignId}>
      <span>{link}</span>
    </EntryHoverCard>
  ) : (
    link
  );
}
