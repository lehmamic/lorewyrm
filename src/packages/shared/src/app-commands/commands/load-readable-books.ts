import { fetchQuery, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { Locale } from '../../i18n/locale';
import type { loadReadableBooksQuery } from './__generated__/loadReadableBooksQuery.graphql';

const booksQuery = graphql`
  query loadReadableBooksQuery($campaignId: ID!, $locale: String!) {
    readableBooks(campaignId: $campaignId, locale: $locale) {
      bookId
      name
    }
  }
`;

export async function loadReadableBooks(environment: IEnvironment, campaignId: string, locale: Locale) {
  const data = await fetchQuery<loadReadableBooksQuery>(environment, booksQuery, { campaignId, locale }).toPromise();

  return data?.readableBooks ?? [];
}
