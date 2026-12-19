import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { Locale } from '../../i18n/locale';
import { RuleSystemStatus } from '../../rule-systems/rule-system-option';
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

  const activeSystems = (data?.ruleSystems ?? []).filter(({ status }) => status === RuleSystemStatus.Active);
  const systems =
    campaigns.length > 0 && !isAdministrator ? campaigns.map(({ ruleSystem }) => ruleSystem) : activeSystems;

  return [...new Set(systems.map(({ id }) => id))].map((systemId) => ({ systemId, campaignId: null }));
}

export async function findCompendiumEntries(environment: IEnvironment, { text, locale, ...context }: CompendiumSearch) {
  const scopes = await loadScopes(environment, context);
  const responses = await Promise.all(
    scopes.map((scope) =>
      fetchQuery<findCompendiumEntriesQuery>(environment, entriesQuery, { ...scope, search: text, locale }).toPromise(),
    ),
  );

  return responses
    .flatMap((response) => response?.compendiumEntries?.nodes ?? [])
    .filter((entry) => !entry.restricted && !entry.removed);
}
