import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { StatusDot, Tooltip } from '@dm-tool/design-system';

import { useLocale } from '../i18n/locale-provider';
import { campaignEncountersPath } from '../routing/app-path';
import type { encounterList_encounter$key } from './__generated__/encounterList_encounter.graphql';
import {
  EncounterItems,
  EncounterLink,
  EncounterLinkMeta,
  EncounterLinkText,
  EncounterLinkTitle,
} from './encounter-list.styled';
import { byTitle } from './encounter-order';
import { ratingTone } from './encounter-rating';
import { useEncounterRatingLabels } from './use-encounter-rating-labels';

export type EncounterListProps = {
  campaignId: string;
  encounters: encounterList_encounter$key;
  activeId: string | null;
};

export function EncounterList({ campaignId, encounters: encountersRef, activeId }: EncounterListProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { summary, description } = useEncounterRatingLabels();
  const encounters = useFragment(
    graphql`
      fragment encounterList_encounter on Encounter @relay(plural: true) {
        id
        title
        rating(locale: $locale) {
          issue
          opponents
          difficulty {
            rating
            value
          }
        }
      }
    `,
    encountersRef,
  );

  return (
    <EncounterItems aria-label={t`Encounters`}>
      {byTitle(encounters, locale).map(({ id, title, rating }) => (
        <li key={id}>
          <Tooltip content={description(rating)} side="right">
            <EncounterLink
              to={campaignEncountersPath(campaignId, id)}
              aria-current={id === activeId ? 'page' : undefined}
            >
              <StatusDot tone={ratingTone(rating)} />
              <EncounterLinkText>
                <EncounterLinkTitle>{title}</EncounterLinkTitle>
                <EncounterLinkMeta>{summary(rating)}</EncounterLinkMeta>
              </EncounterLinkText>
            </EncounterLink>
          </Tooltip>
        </li>
      ))}
    </EncounterItems>
  );
}
