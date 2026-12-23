import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { StatusDot, Tooltip } from '@lorewyrm/design-system';

import type { encounterRatingDot_encounter$key } from './__generated__/encounterRatingDot_encounter.graphql';
import { ratingTone } from './encounter-rating';
import { RatingTrigger } from './encounter-rating-dot.styled';
import { useEncounterRatingLabels } from './use-encounter-rating-labels';

export type EncounterRatingDotProps = {
  encounter: encounterRatingDot_encounter$key;
};

export function EncounterRatingDot({ encounter }: EncounterRatingDotProps) {
  const { t } = useLingui();
  const { summary, description } = useEncounterRatingLabels();
  const { rating } = useFragment(
    graphql`
      fragment encounterRatingDot_encounter on Encounter {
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
    encounter,
  );

  const label = summary(rating);

  return (
    <Tooltip content={description(rating)}>
      <RatingTrigger type="button" aria-label={t`Difficulty: ${label}`}>
        <StatusDot tone={ratingTone(rating)} />
        {label}
      </RatingTrigger>
    </Tooltip>
  );
}
