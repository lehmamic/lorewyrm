import { commitLocalUpdate, graphql } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import type { readOpenBookIdsQuery } from './__generated__/readOpenBookIdsQuery.graphql';

export function readOpenBookIds(
  environment: IEnvironment,
  variables: readOpenBookIdsQuery['variables'],
): ReadonlySet<string> | null {
  let openBookIds: ReadonlySet<string> | null = null;

  commitLocalUpdate(environment, (store) => {
    const { campaign } = store.readUpdatableQuery<readOpenBookIdsQuery>(
      graphql`
        query readOpenBookIdsQuery($id: ID!, $locale: String!) @updatable {
          campaign(id: $id) {
            books(locale: $locale) {
              bookId
              isOpen
            }
          }
        }
      `,
      variables,
    ).updatableData;

    if (campaign?.books) {
      openBookIds = new Set(campaign.books.filter(({ isOpen }) => isOpen).map(({ bookId }) => bookId));
    }
  });

  return openBookIds;
}
