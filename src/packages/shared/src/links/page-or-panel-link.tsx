import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { isPlainClick } from '../routing/is-plain-click';
import { useSideToolFrame } from '../side-tools/side-tool-frame';
import { useEntryPeek } from './entry-peek-context';
import type { EntryRef } from './entry-ref';

export function PageOrPanelLink({
  reference,
  path,
  children,
}: {
  reference: EntryRef;
  path: string;
  children: ReactNode;
}) {
  const { onLeave } = useSideToolFrame();
  const peek = useEntryPeek();

  return (
    <Link
      to={path}
      onClick={(event) => {
        // Only the side panel gives a way to leave it
        if (onLeave && peek && isPlainClick(event)) {
          event.preventDefault();
          peek.open(reference);
        }
      }}
    >
      {children}
    </Link>
  );
}
