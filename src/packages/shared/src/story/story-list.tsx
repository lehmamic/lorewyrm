import { useLingui } from '@lingui/react/macro';
import { ScrollText, SearchX } from 'lucide-react';
import { useState } from 'react';

import { Button, EmptyState } from '@lorewyrm/design-system';

import { LinkIndexProvider } from '../links/link-index-provider';
import { useLoadWhenVisible } from '../lists/use-load-when-visible';
import { useRefreshLoadedPages } from '../relay/use-refresh-loaded-pages';
import { useLoadedPages } from '../routing/url-state';
import { StoryLoadMore, StorySessions } from './story.styled';
import type { StoryOrder, StoryShow } from './story-filter';
import { StorySession } from './story-session';
import { storySessionsFragment, useStorySessions } from './use-story-sessions';

const pageSize = 10;
const maximumRequest = 50;

type StoryListProps = {
  campaignId: string;
  show: StoryShow;
  order: StoryOrder;
  asPlayers: boolean;
  page: number;
  listKey: string;
  onPageChange: (page: number) => void;
  onShowEverything: () => void;
};

export function StoryList({
  campaignId,
  show,
  order,
  asPlayers,
  page,
  listKey,
  onPageChange,
  onShowEverything,
}: StoryListProps) {
  const { t } = useLingui();
  const { fragmentRef, sessions, loaded, loadNext, hasNext, isLoadingNext } = useStorySessions({
    campaignId,
    show,
    order,
    asPlayers,
    pageSize,
  });
  const loadMore = useLoadedPages({
    listKey,
    page,
    onPageChange,
    loaded,
    hasNext,
    isLoadingNext,
    loadNext,
    pageSize,
    maximumRequest,
  });
  useRefreshLoadedPages({
    fragment: storySessionsFragment,
    query: fragmentRef ?? {},
    loaded,
    pageSize,
    maximumRequest,
  });
  const [last, setLast] = useState<HTMLElement | null>(null);
  // While pages of the URL are still missing, `useLoadedPages` loads them.
  const isWaiting = isLoadingNext || loaded < page * pageSize;
  useLoadWhenVisible(hasNext ? last : null, loaded, () => {
    if (!isWaiting) {
      loadMore();
    }
  });

  if (sessions.length === 0) {
    return show.kind ? (
      <EmptyState
        icon={<SearchX />}
        title={t`No entry matches this filter`}
        action={<Button onClick={onShowEverything}>{t`Show everything`}</Button>}
      />
    ) : (
      <EmptyState icon={<ScrollText />} title={t`No session played yet`} />
    );
  }

  const list = (
    <StorySessions>
      {sessions.map((session, index) => (
        <StorySession
          key={session.sessionId}
          ref={index === sessions.length - 1 ? setLast : undefined}
          session={session}
          campaignId={campaignId}
        />
      ))}
    </StorySessions>
  );

  return (
    <>
      {asPlayers ? (
        <LinkIndexProvider campaignId={campaignId} worldId={null} asPlayers>
          {list}
        </LinkIndexProvider>
      ) : (
        list
      )}
      {hasNext && (
        <StoryLoadMore>
          <Button isLoading={isLoadingNext} onClick={loadMore}>
            {t`Load more`}
          </Button>
        </StoryLoadMore>
      )}
    </>
  );
}
