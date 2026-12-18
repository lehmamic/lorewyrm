import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { useLocale } from '../i18n/locale-provider';
import { EncounterRating, type EncounterRatingData, EncounterRatingIssue } from './encounter-rating';

export function useEncounterRatingLabels() {
  const { t } = useLingui();
  const { locale } = useLocale();

  return useMemo(() => {
    const numbers = new Intl.NumberFormat(locale);
    const names = new Intl.ListFormat(locale, { type: 'conjunction' });

    const experience = (value: number) => {
      const amount = numbers.format(value);
      return t`${amount} XP`;
    };

    const ratingLabel = (rating: string) => {
      switch (rating) {
        case EncounterRating.Trivial:
          return t`No XP yet`;
        case EncounterRating.Low:
          return t`Low`;
        case EncounterRating.Moderate:
          return t`Moderate`;
        case EncounterRating.High:
          return t`High`;
        case EncounterRating.Extreme:
          return t`Above High`;
        default:
          return rating;
      }
    };

    const issueLabel = (issue: string | null | undefined, opponents: readonly string[]) => {
      const who = names.format(opponents);

      switch (issue) {
        case EncounterRatingIssue.NoParticipants:
          return t`No character takes part, so there is no budget to compare with.`;
        case EncounterRatingIssue.OpponentNotAvailable:
          return t`Not available any more, or in a locked book: ${who}.`;
        case EncounterRatingIssue.OpponentWithoutStatblock:
          return t`Without a stat block: ${who}.`;
        case EncounterRatingIssue.NotSupported:
          return t`The rule system of this campaign does not rate encounters.`;
        case EncounterRatingIssue.NotRatable:
          return opponents.length > 0
            ? t`The rule system could not rate: ${who}.`
            : t`The rule system could not rate this encounter.`;
        default:
          return t`There is no rating for this encounter.`;
      }
    };

    const summary = (rating: EncounterRatingData) => {
      const difficulty = rating?.difficulty;

      if (!difficulty) {
        return t`Not rated`;
      }
      return difficulty.rating === EncounterRating.Trivial
        ? ratingLabel(difficulty.rating)
        : `${ratingLabel(difficulty.rating)} · ${experience(difficulty.value)}`;
    };

    const description = (rating: EncounterRatingData) => {
      const difficulty = rating?.difficulty;

      if (!difficulty) {
        return issueLabel(rating?.issue, rating?.opponents ?? []);
      }
      if (difficulty.rating === EncounterRating.Trivial) {
        return t`Add enemies to see the difficulty.`;
      }
      const label = ratingLabel(difficulty.rating);
      const value = experience(difficulty.value);
      return t`Difficulty ${label}, ${value}`;
    };

    return { experience, ratingLabel, summary, description };
  }, [locale, t]);
}
