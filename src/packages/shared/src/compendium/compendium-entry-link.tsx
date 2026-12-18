import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router';

import { compendiumEntryPath } from '../routing/app-path';
import { EntryPeekButton } from './compendium-entry-link.styled';
import { useCompendiumPeek } from './compendium-peek-context';

function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function CompendiumEntryLink({ entryId, children }: { entryId: string; children?: ReactNode }) {
  const peek = useCompendiumPeek();

  if (!peek) {
    return <span>{children}</span>;
  }

  if (!peek.campaignId) {
    return (
      <EntryPeekButton type="button" onClick={() => peek.open(entryId)}>
        {children}
      </EntryPeekButton>
    );
  }

  return (
    <Link
      to={compendiumEntryPath(peek.campaignId, entryId)}
      onClick={(event) => {
        if (isPlainClick(event)) {
          event.preventDefault();
          peek.open(entryId);
        }
      }}
    >
      {children}
    </Link>
  );
}
