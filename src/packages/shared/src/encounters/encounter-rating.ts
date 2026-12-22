import { Tone } from '@lorewyrm/design-system';

export const EncounterRating = {
  Trivial: 'trivial' as EncounterRating,
  Low: 'low' as EncounterRating,
  Moderate: 'moderate' as EncounterRating,
  High: 'high' as EncounterRating,
  Extreme: 'extreme' as EncounterRating,
};
export type EncounterRating = 'trivial' | 'low' | 'moderate' | 'high' | 'extreme';

export const EncounterRatingIssue = {
  NoParticipants: 'NO_PARTICIPANTS' as EncounterRatingIssue,
  OpponentNotAvailable: 'OPPONENT_NOT_AVAILABLE' as EncounterRatingIssue,
  OpponentWithoutStatblock: 'OPPONENT_WITHOUT_STATBLOCK' as EncounterRatingIssue,
  NotSupported: 'NOT_SUPPORTED' as EncounterRatingIssue,
  NotRatable: 'NOT_RATABLE' as EncounterRatingIssue,
};
export type EncounterRatingIssue =
  'NO_PARTICIPANTS' | 'OPPONENT_NOT_AVAILABLE' | 'OPPONENT_WITHOUT_STATBLOCK' | 'NOT_SUPPORTED' | 'NOT_RATABLE';

export type EncounterRatingData =
  | {
      readonly issue: string | null | undefined;
      readonly opponents: readonly string[];
      readonly difficulty: { readonly rating: string; readonly value: number } | null | undefined;
    }
  | null
  | undefined;

const tones: Record<string, Tone | undefined> = {
  [EncounterRating.Low]: Tone.Success,
  [EncounterRating.Moderate]: Tone.Info,
  [EncounterRating.High]: Tone.Warning,
  [EncounterRating.Extreme]: Tone.Danger,
};

export function ratingTone(rating: EncounterRatingData): Tone {
  return tones[rating?.difficulty?.rating ?? ''] ?? Tone.Neutral;
}
