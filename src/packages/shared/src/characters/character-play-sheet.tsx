import { useEffect, useMemo, useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { CharacterDraft, DerivedStats, RollDescription } from '@dm-tool/system-api';

import { CharacterSheet } from '../character-sheet/character-sheet';
import { SheetPlayProvider } from '../character-sheet/sheet-play';
import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { useLocale } from '../i18n/locale-provider';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import type { characterPlaySheet_character$key } from './__generated__/characterPlaySheet_character.graphql';
import { LockedOptionsAlert } from './locked-options-alert';
import { useCharacterPlay } from './use-character-play';
import { useLockedOptions } from './use-locked-options';
import { useRefreshCharacterCalculationMutation } from './use-refresh-character-calculation-mutation';

type CharacterPlaySheetProps = LoadedRules & {
  character: characterPlaySheet_character$key;
  isPlayable: boolean;
  onReplace?: () => void;
  isProcessing: boolean;
};

export function CharacterPlaySheet({
  character: characterRef,
  pack,
  pluginId,
  isPlayable,
  onReplace,
  isProcessing,
}: CharacterPlaySheetProps) {
  const { locale } = useLocale();
  const { execute: refresh } = useRefreshCharacterCalculationMutation();
  const character = useFragment(
    graphql`
      fragment characterPlaySheet_character on Character {
        id
        state
        play
        currentCampaign {
          campaignId
        }
        calculation {
          pluginVersion
          stats
          rolls(locale: $locale)
        }
      }
    `,
    characterRef,
  );
  const { id, state, calculation } = character;
  const locked = useLockedOptions(id, character.currentCampaign?.campaignId ?? null);
  const isFrozen = locked.length > 0;
  const { values, play, enqueue } = useCharacterPlay(id, character.play, isFrozen);
  const draft = useMemo(
    () => (state ? { ...(JSON.parse(state) as CharacterDraft), play: values } : null),
    [state, values],
  );
  const { stats, rolls } = calculation ?? {};
  const stored = useMemo(
    (): CharacterSheetData | null =>
      isFrozen && stats && rolls
        ? { stats: JSON.parse(stats) as DerivedStats, rolls: JSON.parse(rolls) as RollDescription[], hasFailed: false }
        : null,
    [isFrozen, rolls, stats],
  );

  const isOutdated = calculation?.pluginVersion !== pluginId.split('@')[1];
  const hasRefreshed = useRef(false);
  useEffect(() => {
    if (isPlayable && isOutdated && !isFrozen && !hasRefreshed.current) {
      hasRefreshed.current = true;
      enqueue(() => refresh({ input: { id }, locale })).catch(() => undefined);
    }
  }, [enqueue, id, isFrozen, isOutdated, isPlayable, locale, refresh]);

  return (
    draft && (
      <>
        <LockedOptionsAlert options={locked} onReplace={onReplace} isProcessing={isProcessing} />
        <SheetPlayProvider value={isPlayable ? play : null}>
          <CharacterSheet pack={pack} pluginId={pluginId} character={draft} stored={stored} />
        </SheetPlayProvider>
      </>
    )
  );
}
