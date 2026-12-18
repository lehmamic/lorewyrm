import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { loadSceneLinksQuery } from './__generated__/loadSceneLinksQuery.graphql';
import type { SceneLink } from './scene-transitions';

const sceneLinksQuery = graphql`
  query loadSceneLinksQuery($campaignId: ID!) {
    node(id: $campaignId) {
      ... on Campaign {
        sceneTransitions {
          sourceId
          targetId
          condition
        }
      }
    }
  }
`;

export async function loadSceneLinks(environment: IEnvironment, campaignId: string): Promise<SceneLink[]> {
  const data = await fetchQuery<loadSceneLinksQuery>(
    environment,
    sceneLinksQuery,
    { campaignId },
    { fetchPolicy: 'network-only' },
  ).toPromise();

  if (!data?.node?.sceneTransitions) {
    throw new Error('The transitions could not be loaded');
  }

  return data.node.sceneTransitions.map((link) => ({ ...link, condition: link.condition ?? null }));
}
