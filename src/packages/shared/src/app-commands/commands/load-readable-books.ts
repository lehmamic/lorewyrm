import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { Locale } from '../../i18n/locale';
import { RuleSystemStatus } from '../../rule-systems/rule-system-option';
import type { loadReadableBooksQuery } from './__generated__/loadReadableBooksQuery.graphql';
import type { loadReadableBooksSystemsQuery } from './__generated__/loadReadableBooksSystemsQuery.graphql';

const systemsQuery = graphql`
  query loadReadableBooksSystemsQuery {
    ruleSystems {
      id
      status
    }
  }
`;

const booksQuery = graphql`
  query loadReadableBooksQuery($campaignId: ID, $systemId: String, $locale: String!) {
    readableBooks(campaignId: $campaignId, systemId: $systemId, locale: $locale) {
      bookId
      name
    }
  }
`;

async function loadActiveSystemIds(environment: IEnvironment): Promise<string[]> {
  const data = await fetchQuery<loadReadableBooksSystemsQuery>(
    environment,
    systemsQuery,
    {},
    { fetchPolicy: 'store-or-network' },
  ).toPromise();

  return (data?.ruleSystems ?? []).filter(({ status }) => status === RuleSystemStatus.Active).map(({ id }) => id);
}

export async function loadReadableBooks(
  environment: IEnvironment,
  { campaignId, locale }: { campaignId: string | null; locale: Locale },
) {
  const systemIds = campaignId === null ? await loadActiveSystemIds(environment) : [null];
  const responses = await Promise.all(
    systemIds.map((systemId) =>
      fetchQuery<loadReadableBooksQuery>(environment, booksQuery, { campaignId, systemId, locale }).toPromise(),
    ),
  );

  return responses.flatMap((response) => response?.readableBooks ?? []);
}
