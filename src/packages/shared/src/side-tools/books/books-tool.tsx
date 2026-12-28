import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { ToolPanel, ToolPanelBody } from '@lorewyrm/design-system';

import { PeekBoundary } from '../../links/peek-boundary';
import { PassDetailsScope } from '../details/details-scope';
import type { SideToolContentProps } from '../side-tool';
import { SideToolFrameContext } from '../side-tool-frame';
import { SideToolHeader } from '../side-tool-header';
import { SideToolId } from '../side-tool-id';
import { useSideTools } from '../side-tools-context';
import { previousEntry } from '../tool-history';
import { ToolQueryBoundary } from '../tool-query-boundary';
import { type BookPlace, bookPlaceKey, parseBookPlaceKey } from './book-place';
import { BooksToolReader } from './books-tool-reader';
import { BooksToolShelf } from './books-tool-shelf';

export function BooksTool({ entry, campaignId }: SideToolContentProps) {
  const { t } = useLingui();
  const { state, open, leave } = useSideTools();
  const place = entry ? parseBookPlaceKey(entry) : null;
  const openPlace = useCallback(
    (next: BookPlace) => open({ toolId: SideToolId.Books, entry: bookPlaceKey(next) }),
    [open],
  );
  const showShelf = () => open({ toolId: SideToolId.Books, entry: null });
  const goBack = () => open({ toolId: SideToolId.Books, entry: previousEntry(state.histories[SideToolId.Books]) });

  return (
    <PassDetailsScope campaignId={campaignId}>
      <ToolPanel hidden={place !== null}>
        <SideToolHeader title={t`Books`} />
        <ToolPanelBody>
          <ToolQueryBoundary>
            <BooksToolShelf campaignId={campaignId} onOpen={openPlace} />
          </ToolQueryBoundary>
        </ToolPanelBody>
      </ToolPanel>
      {place && (
        <SideToolFrameContext value={{ goBack, onLeave: leave }}>
          <PeekBoundary key={place.bookId}>
            <BooksToolReader campaignId={campaignId} place={place} onOpen={openPlace} onShowShelf={showShelf} />
          </PeekBoundary>
        </SideToolFrameContext>
      )}
    </PassDetailsScope>
  );
}
