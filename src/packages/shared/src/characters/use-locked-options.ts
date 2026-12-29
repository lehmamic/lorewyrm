import { graphql } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { useLockedOptionsQuery, useLockedOptionsQuery$data } from './__generated__/useLockedOptionsQuery.graphql';

export type LockedOption = NonNullable<useLockedOptionsQuery$data['character']>['lockedOptions'][number];

const none: readonly LockedOption[] = [];

export function useLockedOptions(characterId: string, campaignId: string | null): readonly LockedOption[] {
  const { locale } = useLocale();
  const { character } = useRevisitedQuery<useLockedOptionsQuery>(
    graphql`
      query useLockedOptionsQuery($characterId: ID!, $locale: String!) {
        character(id: $characterId) {
          id
          lockedOptions(locale: $locale) {
            entryId
            name
            books
            isChosen
            isItem
          }
        }
      }
    `,
    { characterId, locale },
    { fetchKey: campaignId ?? '' },
  );

  return character?.lockedOptions ?? none;
}
