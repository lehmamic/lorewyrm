import { useEffect, useMemo, useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { DerivedStats } from '@lorewyrm/plugin-api';

import { CharacterSheet, type CharacterSheetProps } from '../character-sheet/character-sheet';
import { SheetPlayProvider } from '../character-sheet/sheet-play';
import { useLocale } from '../i18n/locale-provider';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import type { characterPlaySheet_character$key } from './__generated__/characterPlaySheet_character.graphql';
import { AdditionsProvider } from './additions-context';
import { ChoiceChanges } from './choice-changes';
import { LockedOptionsAlert } from './locked-options-alert';
import { useCharacterPlay } from './use-character-play';
import { useCharacterState, useStoredCalculation } from './use-character-state';
import { useLockedOptions } from './use-locked-options';
import { useRefreshCharacterCalculationMutation } from './use-refresh-character-calculation-mutation';

type CharacterPlaySheetProps = LoadedRules &
  Pick<
    CharacterSheetProps,
    | 'activeTab'
    | 'onTabChange'
    | 'actionFilter'
    | 'onActionFilterChange'
    | 'featureFilter'
    | 'onFeatureFilterChange'
    | 'itemSearch'
    | 'onItemSearchChange'
    | 'itemFilter'
    | 'onItemFilterChange'
  > & {
    character: characterPlaySheet_character$key;
    isPlayable: boolean;
    onReplace?: () => void;
    isProcessing: boolean;
  };

export function CharacterPlaySheet({
  character: characterRef,
  pack,
  pluginId,
  api,
  isPlayable,
  onReplace,
  isProcessing,
  activeTab,
  onTabChange,
  actionFilter,
  onActionFilterChange,
  featureFilter,
  onFeatureFilterChange,
  itemSearch,
  onItemSearchChange,
  itemFilter,
  onItemFilterChange,
}: CharacterPlaySheetProps) {
  const { locale } = useLocale();
  const { execute: refresh } = useRefreshCharacterCalculationMutation();
  const character = useFragment(
    graphql`
      fragment characterPlaySheet_character on Character {
        id
        state
        play
        additions {
          entryId
          role
          note
          isFromGameMaster
        }
        isCalculationOutdated
        migrationHold {
          reason
        }
        draft {
          workflowId
        }
        ruleOptions {
          optionId
          isEnabled
        }
        currentCampaign {
          campaignId
        }
        calculation {
          stats
          rolls(locale: $locale)
        }
      }
    `,
    characterRef,
  );
  const { id, state, calculation, isCalculationOutdated: isOutdated } = character;
  const locked = useLockedOptions(id, character.currentCampaign?.campaignId ?? null);
  const isFrozen = locked.length > 0 || Boolean(character.migrationHold);
  const { values, play, enqueue } = useCharacterPlay(id, character.play, isFrozen);
  const draft = useCharacterState(state, values, character.additions);
  const stored = useStoredCalculation(calculation, isFrozen);

  const hasGroups = useMemo(
    () => Boolean(calculation?.stats && (JSON.parse(calculation.stats) as DerivedStats).groups?.length),
    [calculation?.stats],
  );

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
          <AdditionsProvider value={character.additions}>
            <ChoiceChanges
              pack={pack}
              pluginId={pluginId}
              api={api}
              characterId={id}
              state={state}
              additions={character.additions}
              ruleOptions={character.ruleOptions}
              isAllowed={isPlayable && !isFrozen && !character.draft}
              hasGroups={hasGroups}
              enqueue={enqueue}
            >
              <CharacterSheet
                pack={pack}
                pluginId={pluginId}
                character={draft}
                stored={stored}
                activeTab={activeTab}
                onTabChange={onTabChange}
                actionFilter={actionFilter}
                onActionFilterChange={onActionFilterChange}
                featureFilter={featureFilter}
                onFeatureFilterChange={onFeatureFilterChange}
                itemSearch={itemSearch}
                onItemSearchChange={onItemSearchChange}
                itemFilter={itemFilter}
                onItemFilterChange={onItemFilterChange}
              />
            </ChoiceChanges>
          </AdditionsProvider>
        </SheetPlayProvider>
      </>
    )
  );
}
