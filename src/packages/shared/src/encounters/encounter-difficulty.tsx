import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize, HintMark, Progress, StatusDot } from '@lorewyrm/design-system';

import type { encounterDifficulty_encounter$key } from './__generated__/encounterDifficulty_encounter.graphql';
import { EncounterHint } from './encounter-builder.styled';
import {
  DifficultyFacts,
  DifficultyMark,
  DifficultyScale,
  DifficultyStrip,
  DifficultySummary,
  DifficultyThresholds,
  ThresholdValue,
} from './encounter-difficulty.styled';
import { ratingTone } from './encounter-rating';
import { useEncounterRatingLabels } from './use-encounter-rating-labels';

const headroom = 1.15;

export function EncounterDifficulty({ encounter }: { encounter: encounterDifficulty_encounter$key }) {
  const { t } = useLingui();
  const { experience, ratingLabel, summary, description } = useEncounterRatingLabels();
  const { rating } = useFragment(
    graphql`
      fragment encounterDifficulty_encounter on Encounter {
        rating(locale: $locale) {
          issue
          opponents
          difficulty {
            rating
            value
            thresholds {
              rating
              value
            }
          }
        }
      }
    `,
    encounter,
  );
  const difficulty = rating?.difficulty;
  const tone = ratingTone(rating);
  const scale = difficulty
    ? Math.max(difficulty.value, ...difficulty.thresholds.map(({ value }) => value * headroom), 1)
    : 1;

  return (
    <DifficultyStrip aria-labelledby="difficulty-heading">
      <DifficultyFacts>
        <Heading level={3} size={HeadingSize.Small} id="difficulty-heading">
          {t`Difficulty`}
        </Heading>
        <DifficultySummary role="status">
          <StatusDot tone={tone} />
          {summary(rating)}
        </DifficultySummary>
        {difficulty && (
          <>
            <HintMark
              short="?"
              label={t`How the difficulty is rated`}
              reason={t`The XP of all enemies compared with the budget of the characters taking part. Their number adds nothing on top, and allies do not change it.`}
            />
            <DifficultyThresholds aria-label={t`XP budget of the party`}>
              {difficulty.thresholds.map(({ rating: threshold, value }) => (
                <li key={threshold}>
                  {ratingLabel(threshold)} <ThresholdValue>{experience(value)}</ThresholdValue>
                </li>
              ))}
            </DifficultyThresholds>
          </>
        )}
      </DifficultyFacts>
      {difficulty ? (
        <DifficultyScale>
          <Progress
            label={t`XP of the enemies`}
            value={difficulty.value}
            max={scale}
            valueLabel={summary(rating)}
            tone={tone}
          />
          {difficulty.thresholds.map(({ rating: threshold, value }) => (
            <DifficultyMark key={threshold} $position={`${(value / scale) * 100}%`} aria-hidden />
          ))}
        </DifficultyScale>
      ) : (
        <EncounterHint role="status">{description(rating)}</EncounterHint>
      )}
    </DifficultyStrip>
  );
}
