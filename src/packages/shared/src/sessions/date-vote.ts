import { Tone } from '@lorewyrm/design-system';

export const DateVote = {
  Yes: 'YES' as DateVote,
  Maybe: 'MAYBE' as DateVote,
  No: 'NO' as DateVote,
};
export type DateVote = 'YES' | 'MAYBE' | 'NO';

export const dateVotes: DateVote[] = [DateVote.Yes, DateVote.Maybe, DateVote.No];

export const voteTones: Record<DateVote, Tone> = {
  YES: Tone.Success,
  MAYBE: Tone.Warning,
  NO: Tone.Danger,
};
