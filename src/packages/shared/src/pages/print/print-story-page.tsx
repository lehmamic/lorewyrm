import { useLingui } from '@lingui/react/macro';
import { ScrollText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { Button, ContentArea, ContentWidth, EmptyState, PrintPaper, Spinner, Switch } from '@lorewyrm/design-system';

import { PrintReady } from '../../print/print-document-context';
import { usePrintFormat } from '../../print/print-format-context';
import { PrintLayout } from '../../print/print-layout';
import { PrintNotices } from '../../print/print-layout.styled';
import { PrintMessage } from '../../print/print-message';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { AppPath, campaignStoryPath } from '../../routing/app-path';
import { optionalParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { PrintStoryRoot } from '../../story/print-story.styled';
import { PrintStorySession } from '../../story/print-story-session';
import { everything, type StoryOrder, storySchema, storySearch, storyShowOf } from '../../story/story-filter';
import { useStoryCharacters } from '../../story/use-story-characters';
import { useStorySessions } from '../../story/use-story-sessions';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { printStoryPageQuery } from './__generated__/printStoryPageQuery.graphql';

const pageSize = 50;
const secretsSchema: UrlSchema<{ secrets: string | null }> = { secrets: optionalParameter('secrets') };

type StoryDocumentProps = {
  campaignId: string;
  campaignName: string;
  show: string | null;
  order: StoryOrder;
  asPlayers: boolean;
};

function StoryDocument({ campaignId, campaignName, show, order, asPlayers }: StoryDocumentProps) {
  const { t } = useLingui();
  const format = usePrintFormat();
  const characters = useStoryCharacters(campaignId, asPlayers);
  const filter = storyShowOf(show, characters);
  const { sessions, loadNext, hasNext, isLoadingNext } = useStorySessions({
    campaignId,
    show: filter,
    order,
    asPlayers,
    pageSize,
  });
  // The diary of the filter can be hidden from the readers of the print. That must not print all the others.
  const isUnknownFilter = show !== null && filter.value === everything;
  const [hasFailed, setHasFailed] = useState(false);
  const title = t`The story so far`;

  useEffect(() => {
    if (hasNext && !isLoadingNext && !hasFailed) {
      loadNext(pageSize, { onComplete: (error) => error && setHasFailed(true) });
    }
  }, [hasFailed, hasNext, isLoadingNext, loadNext]);

  if (isUnknownFilter) {
    return <PrintMessage icon={<ScrollText />} title={t`No entry matches this filter`} />;
  }
  // A part of the story is never shown, so that the browser cannot print it either.
  if (hasFailed) {
    return (
      <ContentArea width={ContentWidth.Form}>
        <EmptyState
          title={t`The story could not be loaded completely`}
          action={<Button onClick={() => setHasFailed(false)}>{t`Try again`}</Button>}
        />
      </ContentArea>
    );
  }
  if (hasNext) {
    return <Spinner label={t`Loading`} />;
  }
  if (sessions.length === 0) {
    return (
      <PrintMessage
        icon={<ScrollText />}
        title={filter.kind ? t`No entry matches this filter` : t`No session played yet`}
      />
    );
  }
  return (
    <PrintPaper format={format}>
      <PrintStoryRoot>
        <h2>
          {campaignName}: {title}
        </h2>
        {sessions.map((session) => (
          <PrintStorySession key={session.sessionId} session={session} />
        ))}
      </PrintStoryRoot>
      <PrintReady title={`${campaignName}: ${title}`} />
    </PrintPaper>
  );
}

function StoryPrint({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const [{ show, order }] = useUrlState(storySchema);
  const [{ secrets }, change] = useUrlState(secretsSchema);
  const { campaign } = useFreshQuery<printStoryPageQuery>(
    graphql`
      query printStoryPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
        }
      }
    `,
    { id: campaignId },
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }
  const printsSecrets = campaign.viewerCanEdit && secrets === '1';

  return (
    <>
      {campaign.viewerCanEdit && (
        <PrintNotices>
          <Switch
            label={t`Print the secret parts`}
            checked={printsSecrets}
            onCheckedChange={(next) => change({ secrets: next ? '1' : null })}
          />
        </PrintNotices>
      )}
      <PageQueryBoundary>
        <StoryDocument
          key={String(printsSecrets)}
          campaignId={campaignId}
          campaignName={campaign.name}
          show={show}
          order={order}
          asPlayers={campaign.viewerCanEdit && !printsSecrets}
        />
      </PageQueryBoundary>
    </>
  );
}

export function PrintStoryPage() {
  const { campaignId = '' } = useParams();
  const [filters] = useUrlState(storySchema);

  return (
    <PrintLayout backTo={campaignStoryPath(campaignId, storySearch(filters))}>
      <StoryPrint campaignId={campaignId} />
    </PrintLayout>
  );
}
