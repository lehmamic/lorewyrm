import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import { searchableSystems } from '../../compendium/searchable-systems';
import type { Locale } from '../../i18n/locale';
import type { findCompendiumEntriesQuery } from './__generated__/findCompendiumEntriesQuery.graphql';
import type { findCompendiumEntriesSystemsQuery } from './__generated__/findCompendiumEntriesSystemsQuery.graphql';

const systemsQuery = graphql`
  query findCompendiumEntriesSystemsQuery {
    myCampaigns {
      id
      ruleSystem {
        id
      }
    }
    ruleSystems {
      id
      status
    }
  }
`;

const entriesQuery = graphql`
  query findCompendiumEntriesQuery($systemId: String!, $search: String!, $locale: String!, $campaignId: ID) {
    compendiumEntries(systemId: $systemId, search: $search, locale: $locale, campaignId: $campaignId, first: 100) {
      totalCount
      nodes {
        id
        name
        type
        typeDefinition
        restricted
        removed
        sources {
          source
        }
      }
    }
  }
`;

export type CompendiumSearch = {
  text: string;
  locale: Locale;
  campaignId: string | null;
  isAdministrator: boolean;
};

type SearchScope = { systemId: string; campaignId: string | null };

async function loadScopes(
  environment: IEnvironment,
  { campaignId, isAdministrator }: Pick<CompendiumSearch, 'campaignId' | 'isAdministrator'>,
): Promise<SearchScope[]> {
  const data = await fetchQuery<findCompendiumEntriesSystemsQuery>(
    environment,
    systemsQuery,
    {},
    { fetchPolicy: 'store-or-network' },
  ).toPromise();
  const campaigns = data?.myCampaigns ?? [];
  const active = campaigns.find(({ id }) => id === campaignId);

  if (active) {
    return [{ systemId: active.ruleSystem.id, campaignId: active.id }];
  }

  return searchableSystems(campaigns, data?.ruleSystems ?? [], isAdministrator).map(({ id }) => ({
    systemId: id,
    campaignId: null,
  }));
}

export async function findCompendiumEntries(environment: IEnvironment, { text, locale, ...context }: CompendiumSearch) {
  const scopes = await loadScopes(environment, context);
  const responses = await Promise.all(
    scopes.map((scope) =>
      fetchQuery<findCompendiumEntriesQuery>(environment, entriesQuery, { ...scope, search: text, locale }).toPromise(),
    ),
  );

  const nodes = responses.flatMap((response) => response?.compendiumEntries?.nodes ?? []);
  const entries = nodes.filter((entry) => !entry.restricted && !entry.removed);
  const matches = responses.reduce((sum, response) => sum + (response?.compendiumEntries?.totalCount ?? 0), 0);

  return { entries, total: Math.max(matches - (nodes.length - entries.length), entries.length) };
}
