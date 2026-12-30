import type { MouseEvent } from 'react';

import { isPlainClick } from '../routing/is-plain-click';
import { useSideToolFrame } from '../side-tools/side-tool-frame';
import { useEntryPeek } from './entry-peek-context';
import type { EntryRef } from './entry-ref';

// For a link to a page: inside the side panel it opens the entry there and leaves the page alone
export function useOpenInPanel() {
  const { onLeave } = useSideToolFrame();
  const peek = useEntryPeek();

  return (reference: EntryRef) => (event: MouseEvent) => {
    // Only the side panel gives a way to leave it
    if (onLeave && peek && isPlainClick(event)) {
      event.preventDefault();
      peek.open(reference);
    }
  };
}
