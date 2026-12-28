import { graphql, usePaginationFragment } from 'react-relay';

import { useFreshQuery } from '../relay/use-fresh-query';
import type { useStorySessions_campaign$key } from './__generated__/useStorySessions_campaign.graphql';
import type { useStorySessionsPaginationQuery } from './__generated__/useStorySessionsPaginationQuery.graphql';
import type { useStorySessionsQuery } from './__generated__/useStorySessionsQuery.graphql';
import { StoryOrder, type StoryShow } from './story-filter';

export const storySessionsFragment = graphql`
  fragment useStorySessions_campaign on Campaign
  @argumentDefinitions(
    kind: { type: "SessionLogKind" }
    characterId: { type: "ID" }
    oldestFirst: { type: "Boolean!" }
    asPlayers: { type: "Boolean!" }
    count: { type: "Int!" }
    cursor: { type: "String" }
  )
  @refetchable(queryName: "useStorySessionsPaginationQuery") {
    story(
      kind: $kind
      characterId: $characterId
      oldestFirst: $oldestFirst
      asPlayers: $asPlayers
      first: $count
      after: $cursor
    ) @connection(key: "useStorySessions_story") {
      edges {
        node {
          sessionId
          ...storySession_session
          ...printStorySession_session
        }
      }
    }
  }
`;

type StorySessionsOptions = {
  campaignId: string;
  show: StoryShow;
  order: StoryOrder;
  asPlayers: boolean;
  pageSize: number;
};

export function useStorySessions({ campaignId, show, order, asPlayers, pageSize }: StorySessionsOptions) {
  const { campaign } = useFreshQuery<useStorySessionsQuery>(
    graphql`
      query useStorySessionsQuery(
        $id: ID!
        $kind: SessionLogKind
        $characterId: ID
        $oldestFirst: Boolean!
        $asPlayers: Boolean!
        $count: Int!
      ) {
        campaign(id: $id) {
          id
          ...useStorySessions_campaign
            @arguments(
              kind: $kind
              characterId: $characterId
              oldestFirst: $oldestFirst
              asPlayers: $asPlayers
              count: $count
            )
        }
      }
    `,
    {
      id: campaignId,
      kind: show.kind,
      characterId: show.characterId,
      oldestFirst: order === StoryOrder.Oldest,
      asPlayers,
      count: pageSize,
    },
  );
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    useStorySessionsPaginationQuery,
    useStorySessions_campaign$key
  >(storySessionsFragment, campaign);
  const edges = data?.story?.edges ?? [];
  // Cursors are positions, so a session marked as played between two pages comes twice.
  const sessions = [...new Map(edges.map(({ node }) => [node.sessionId, node])).values()];

  return { fragmentRef: campaign, sessions, loaded: edges.length, loadNext, hasNext, isLoadingNext };
}
