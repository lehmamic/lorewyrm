import type { ReactNode } from 'react';

import { compendiumEntryPath } from '../routing/app-path';
import { isPlainClick } from '../routing/is-plain-click';
import { EntryPeekButton, EntryTextLink } from './compendium-entry-link.styled';
import { useCompendiumPeek } from './compendium-peek-context';

type CompendiumEntryLinkProps = { entryId: string; isQuiet?: boolean; children?: ReactNode };

export function CompendiumEntryLink({ entryId, isQuiet = false, children }: CompendiumEntryLinkProps) {
  const peek = useCompendiumPeek();

  if (!peek) {
    return <span>{children}</span>;
  }

  if (!peek.campaignId) {
    return (
      <EntryPeekButton type="button" data-quiet={isQuiet || undefined} onClick={() => peek.open(entryId)}>
        {children}
      </EntryPeekButton>
    );
  }

  return (
    <EntryTextLink
      to={compendiumEntryPath(peek.campaignId, entryId)}
      data-quiet={isQuiet || undefined}
      onClick={(event) => {
        if (isPlainClick(event)) {
          event.preventDefault();
          peek.open(entryId);
        }
      }}
    >
      {children}
    </EntryTextLink>
  );
}
