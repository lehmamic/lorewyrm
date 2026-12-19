import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { loadCampaignNpcsQuery } from './__generated__/loadCampaignNpcsQuery.graphql';

const query = graphql`
  query loadCampaignNpcsQuery($id: ID!) {
    campaign(id: $id) {
      id
      npcs {
        articleId
        ...npcList_npcs
      }
    }
  }
`;

export function loadCampaignNpcs(environment: IEnvironment, campaignId: string) {
  return fetchQuery<loadCampaignNpcsQuery>(environment, query, { id: campaignId }).toPromise();
}
