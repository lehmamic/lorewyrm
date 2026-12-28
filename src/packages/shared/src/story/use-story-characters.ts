import { graphql } from 'react-relay';

import { useFreshQuery } from '../relay/use-fresh-query';
import type { useStoryCharactersQuery } from './__generated__/useStoryCharactersQuery.graphql';

export function useStoryCharacters(campaignId: string, asPlayers: boolean) {
  const { campaign } = useFreshQuery<useStoryCharactersQuery>(
    graphql`
      query useStoryCharactersQuery($id: ID!, $asPlayers: Boolean!) {
        campaign(id: $id) {
          id
          storyCharacters(asPlayers: $asPlayers) {
            characterId
            name
          }
        }
      }
    `,
    { id: campaignId, asPlayers },
  );

  return campaign?.storyCharacters ?? [];
}
