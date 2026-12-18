import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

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
  }
`;

const entriesQuery = graphql`
  query findCompendiumEntriesQuery($systemId: String!, $search: String!, $locale: String!) {
    compendiumEntries(systemId: $systemId, search: $search, locale: $locale, first: 100) {
      nodes {
        id
        name
        type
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
};

async function loadSystemIds(environment: IEnvironment, campaignId: string | null): Promise<string[]> {
  const data = await fetchQuery<findCompendiumEntriesSystemsQuery>(
    environment,
    systemsQuery,
    {},
    { fetchPolicy: 'store-or-network' },
  ).toPromise();
  const campaigns = data?.myCampaigns ?? [];
  const active = campaigns.find(({ id }) => id === campaignId);

  return active ? [active.ruleSystem.id] : [...new Set(campaigns.map(({ ruleSystem }) => ruleSystem.id))];
}

export async function findCompendiumEntries(environment: IEnvironment, { text, locale, campaignId }: CompendiumSearch) {
  const systemIds = await loadSystemIds(environment, campaignId);
  const responses = await Promise.all(
    systemIds.map((systemId) =>
      fetchQuery<findCompendiumEntriesQuery>(environment, entriesQuery, { systemId, search: text, locale }).toPromise(),
    ),
  );

  return responses
    .flatMap((response) => response?.compendiumEntries?.nodes ?? [])
    .filter((entry) => !entry.restricted && !entry.removed);
}
