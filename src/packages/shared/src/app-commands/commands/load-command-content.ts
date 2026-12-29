import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { loadCommandContentQuery } from './__generated__/loadCommandContentQuery.graphql';
import type { loadCommandContentWorldQuery } from './__generated__/loadCommandContentWorldQuery.graphql';

export type CommandContentArticle = {
  readonly articleId: string;
  readonly name: string;
  readonly category: string;
  readonly searchTexts: readonly string[];
};

export type CommandContentWorld = {
  readonly id: string;
  readonly name: string;
  readonly appearance: { readonly color: string };
  readonly articles: readonly CommandContentArticle[];
};

export type CommandContent = {
  campaigns: loadCommandContentQuery['response']['myCampaigns'];
  worlds: readonly CommandContentWorld[];
  characters: loadCommandContentQuery['response']['myCharacters'];
  sessions: loadCommandContentQuery['response']['mySessions'];
};

const contentQuery = graphql`
  query loadCommandContentQuery {
    myCampaigns {
      id
      name
      viewerRole
      appearance {
        color
      }
      world {
        worldId
        name
        viewerCanView
      }
      articles {
        articleId
        parentId
        name
        category
        order
        status
        summary
        searchTexts
        isCampaignArticle
      }
      statblocks {
        id
        name
      }
      encounters {
        id
        title
      }
      characters {
        id
        name
        ruleSystem {
          id
          name
        }
        currentCampaign {
          campaignId
          name
        }
      }
    }
    myCharacters {
      id
      name
      ruleSystem {
        id
        name
      }
      currentCampaign {
        campaignId
        name
      }
    }
    mySessions {
      id
      title
      status
      date
      campaign {
        campaignId
        name
      }
    }
    myWorlds {
      id
      name
      appearance {
        color
      }
      articles {
        articleId
        parentId
        name
        category
        order
        status
        summary
        searchTexts
        isCampaignArticle
      }
    }
  }
`;

const worldQuery = graphql`
  query loadCommandContentWorldQuery($id: ID!) {
    world(id: $id) {
      id
      name
      appearance {
        color
      }
      articles {
        articleId
        parentId
        name
        category
        order
        status
        summary
        searchTexts
        isCampaignArticle
      }
    }
  }
`;

export async function loadCommandContent(environment: IEnvironment): Promise<CommandContent> {
  const data = await fetchQuery<loadCommandContentQuery>(environment, contentQuery, {}).toPromise();
  const campaigns = data?.myCampaigns ?? [];
  const worlds = data?.myWorlds ?? [];
  const ownIds = new Set(worlds.map(({ id }) => id));
  const sharedIds = new Set(
    campaigns
      .filter(({ world }) => world.viewerCanView && !ownIds.has(world.worldId))
      .map(({ world }) => world.worldId),
  );
  const shared = await Promise.all(
    [...sharedIds].map((id) => fetchQuery<loadCommandContentWorldQuery>(environment, worldQuery, { id }).toPromise()),
  );

  const characters = new Map(
    [...(data?.myCharacters ?? []), ...campaigns.flatMap((campaign) => campaign.characters)].map((character) => [
      character.id,
      character,
    ]),
  );

  return {
    campaigns,
    worlds: [...worlds, ...shared.flatMap((response) => response?.world ?? [])],
    characters: [...characters.values()],
    sessions: data?.mySessions ?? [],
  };
}
