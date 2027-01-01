import { useLingui } from '@lingui/react/macro';
import { useEffect, useMemo, useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Alert, Tone } from '@lorewyrm/design-system';
import type { DerivedStats } from '@lorewyrm/plugin-api';

import { useSecretsGroup } from '../character-secrets/use-secrets-group';
import { CharacterSheet, type CharacterSheetProps } from '../character-sheet/character-sheet';
import { CraftingTermsProvider } from '../character-sheet/crafting/crafting-terms';
import { type HoldingAccess, HoldingAccessProvider } from '../character-sheet/holding/holding-access';
import { SheetPlayProvider } from '../character-sheet/sheet-play';
import { useLocale } from '../i18n/locale-provider';
import { QueryBoundary } from '../relay/query-boundary';
import { CanRollProvider } from '../rolls/can-roll-context';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import type { characterPlaySheet_character$key } from './__generated__/characterPlaySheet_character.graphql';
import { AdditionsProvider } from './additions-context';
import { isFormerCharacter } from './character-status';
import { ChoiceChanges } from './choice-changes';
import { DetailChanges } from './detail-changes';
import { HoldingPartners } from './holding-partners';
import { LockedOptionsAlert } from './locked-options-alert';
import { useCharacterPlay } from './use-character-play';
import { useCharacterState, useStoredCalculation } from './use-character-state';
import { useLockedOptions } from './use-locked-options';
import { useRefreshCharacterCalculationMutation } from './use-refresh-character-calculation-mutation';
import { useServerChoiceSaving } from './use-server-choice-saving';

type CharacterPlaySheetProps = LoadedRules &
  Pick<
    CharacterSheetProps,
    | 'headingLevel'
    | 'activeTab'
    | 'onTabChange'
    | 'actionFilter'
    | 'onActionFilterChange'
    | 'featureFilter'
    | 'onFeatureFilterChange'
    | 'entryFilter'
    | 'onEntryFilterChange'
    | 'itemSearch'
    | 'onItemSearchChange'
    | 'itemFilter'
    | 'onItemFilterChange'
    | 'sectionFilter'
    | 'onSectionFilterChange'
  > & {
    onShowSection: (tab: string) => void;
    onOffersAliases: () => () => void;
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
  headingLevel,
  activeTab,
  onTabChange,
  actionFilter,
  onActionFilterChange,
  featureFilter,
  onFeatureFilterChange,
  entryFilter,
  onEntryFilterChange,
  itemSearch,
  onItemSearchChange,
  itemFilter,
  onItemFilterChange,
  sectionFilter,
  onSectionFilterChange,
  onShowSection,
  onOffersAliases,
}: CharacterPlaySheetProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { execute: refresh } = useRefreshCharacterCalculationMutation();
  const character = useFragment(
    graphql`
      fragment characterPlaySheet_character on Character {
        id
        state
        play
        status
        viewerCanEdit
        viewerIsGameMaster
        aliases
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
        ...useSecretsGroup_character
      }
    `,
    characterRef,
  );
  const { id, state, calculation, viewerCanEdit, isCalculationOutdated: isOutdated } = character;
  const secrets = useSecretsGroup(character, headingLevel ?? 2);
  const choiceSaving = useServerChoiceSaving(id);
  const locked = useLockedOptions(id, character.currentCampaign?.campaignId ?? null);
  const isFrozen = locked.length > 0 || Boolean(character.migrationHold);
  const { values, play, enqueue } = useCharacterPlay(id, character.play, isFrozen);
  const draft = useCharacterState(state, values, character.additions);
  // A reader calculates nothing and gets what the server has, also when it is old
  const isReadingOldValues = !viewerCanEdit && isOutdated;
  const stored = useStoredCalculation(calculation, isFrozen || isReadingOldValues);

  const campaignId = character.currentCampaign?.campaignId ?? null;
  const { holding } = pack;
  const holdingAccess = useMemo(
    (): HoldingAccess => ({
      mayCall: character.viewerIsGameMaster || campaignId === null,
      partners:
        holding && campaignId !== null
          ? (level) => (
              <QueryBoundary fallback={null} errorFallback={null}>
                <HoldingPartners
                  characterId={id}
                  campaignId={campaignId}
                  values={values}
                  pack={pack}
                  holding={holding}
                  level={level}
                />
              </QueryBoundary>
            )
          : null,
    }),
    [campaignId, character.viewerIsGameMaster, holding, id, pack, values],
  );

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

  const blockedReason = isFormerCharacter(character.status)
    ? 'former'
    : character.migrationHold
      ? 'migration'
      : character.draft
        ? 'openWorkflow'
        : null;

  return (
    draft && (
      <>
        {viewerCanEdit && <LockedOptionsAlert options={locked} onReplace={onReplace} isProcessing={isProcessing} />}
        {isReadingOldValues && calculation && (
          <Alert
            tone={Tone.Warning}
            role="status"
            title={t`These values are out of date`}
            description={t`The choices or the rules have changed since the values were calculated, so numbers such as hit points can be wrong.`}
          />
        )}
        <SheetPlayProvider value={isPlayable ? play : null}>
          <AdditionsProvider value={character.additions}>
            <ChoiceChanges
              pack={pack}
              pluginId={pluginId}
              api={api}
              saving={choiceSaving}
              state={state}
              additions={character.additions}
              ruleOptions={character.ruleOptions}
              isAllowed={isPlayable && !isFrozen && !character.draft}
              hasGroups={hasGroups}
              enqueue={enqueue}
            >
              <DetailChanges
                pack={pack}
                characterId={id}
                state={state}
                character={draft}
                aliases={character.aliases}
                viewerCanEdit={viewerCanEdit}
                blockedReason={blockedReason}
                enqueue={enqueue}
                onShowSection={onShowSection}
                onOffersAliases={onOffersAliases}
              >
                <CraftingTermsProvider value={character.viewerIsGameMaster || !character.currentCampaign}>
                  <CanRollProvider value={viewerCanEdit}>
                    <HoldingAccessProvider value={holdingAccess}>
                      <CharacterSheet
                        pack={pack}
                        pluginId={pluginId}
                        character={draft}
                        stored={stored}
                        headingLevel={headingLevel}
                        activeTab={activeTab}
                        onTabChange={onTabChange}
                        actionFilter={actionFilter}
                        onActionFilterChange={onActionFilterChange}
                        featureFilter={featureFilter}
                        onFeatureFilterChange={onFeatureFilterChange}
                        entryFilter={entryFilter}
                        onEntryFilterChange={onEntryFilterChange}
                        sectionFilter={sectionFilter}
                        onSectionFilterChange={onSectionFilterChange}
                        itemSearch={itemSearch}
                        onItemSearchChange={onItemSearchChange}
                        itemFilter={itemFilter}
                        onItemFilterChange={onItemFilterChange}
                        onShowSection={onShowSection}
                        extraGroup={secrets}
                      />
                    </HoldingAccessProvider>
                  </CanRollProvider>
                </CraftingTermsProvider>
              </DetailChanges>
            </ChoiceChanges>
          </AdditionsProvider>
        </SheetPlayProvider>
      </>
    )
  );
}
