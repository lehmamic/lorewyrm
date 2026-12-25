import { useMemo } from 'react';

import type { CharacterDraft, CharacterPlay, DerivedStats, RollDescription } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { type AddedEntry, characterDraftOf } from './character-draft-of';

type Calculation = { readonly stats: string; readonly rolls: string | null | undefined };

export function useCharacterState(
  state: string | null | undefined,
  play: CharacterPlay,
  additions: readonly AddedEntry[],
): CharacterDraft | null {
  return useMemo(() => (state ? characterDraftOf(state, play, additions) : null), [additions, play, state]);
}

export function useStoredCalculation(
  calculation: Calculation | null | undefined,
  isFrozen: boolean,
): CharacterSheetData | null {
  const { stats, rolls } = calculation ?? {};
  return useMemo(
    () =>
      isFrozen && stats && rolls
        ? { stats: JSON.parse(stats) as DerivedStats, rolls: JSON.parse(rolls) as RollDescription[], hasFailed: false }
        : null,
    [isFrozen, rolls, stats],
  );
}
