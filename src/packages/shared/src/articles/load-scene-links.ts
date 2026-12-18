import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { loadSceneLinksQuery } from './__generated__/loadSceneLinksQuery.graphql';
import type { SceneLink } from './scene-transitions';

const sceneLinksQuery = graphql`
  query loadSceneLinksQuery($campaignId: ID!) {
    campaign(id: $campaignId) {
      id
      sceneTransitions {
        sourceId
        targetId
        condition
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

  return (data?.campaign?.sceneTransitions ?? []).map((link) => ({ ...link, condition: link.condition ?? null }));
}
