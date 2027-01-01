import { useLingui } from '@lingui/react/macro';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { graphql } from 'react-relay';
import { Link, Navigate, useNavigate, useParams } from 'react-router';

import { Alert, AppThemeScope, Button, ButtonVariant, Heading, Spinner, Tone } from '@lorewyrm/design-system';
import type { Workflow } from '@lorewyrm/plugin-api';

import { AppCommandSection } from '../../app-commands/app-command';
import { CharacterSecretsSection } from '../../character-secrets/character-secrets-section';
import { CharacterSheet } from '../../character-sheet/character-sheet';
import { DetailsEditingProvider } from '../../character-sheet/details-editing-context';
import { fallbackHeadLayout } from '../../character-sheet/header/fallback-head-layout';
import { type Head, HeadContext, type HeadParts } from '../../character-sheet/header/head-context';
import { SheetHead } from '../../character-sheet/header/sheet-head';
import { AlertButtons } from '../../characters/alert-buttons.styled';
import { CharacterAdditions } from '../../characters/character-additions';
import { CharacterAliases } from '../../characters/character-aliases';
import { CharacterDialog } from '../../characters/character-dialog';
import { CharacterDialogs } from '../../characters/character-dialogs';
import { characterDraftOf } from '../../characters/character-draft-of';
import { CharacterFacts } from '../../characters/character-facts';
import { CharacterFlowCommands, CharacterFlows } from '../../characters/character-flows';
import { CharacterHeadAvatar } from '../../characters/character-head';
import { HeadActions, HeadNameBar } from '../../characters/character-head.styled';
import { CharacterHistory } from '../../characters/character-history';
import { CharacterMenu } from '../../characters/character-menu';
import { CharacterPlaySheet } from '../../characters/character-play-sheet';
import { CharacterRulesScope } from '../../characters/character-rules-scope';
import { CharacterStatus, isFormerCharacter } from '../../characters/character-status';
import { CharacterStatusBadge } from '../../characters/character-status-badge';
import { CharacterUpgradeAlert } from '../../characters/character-upgrade-alert';
import { MigrationHoldAlert } from '../../characters/migration-hold-alert';
import { NpcReturnAlert } from '../../characters/npc-return-alert';
import { RuleSystemChanged } from '../../characters/rule-system-changed';
import { StoredCharacterValues } from '../../characters/stored-character-values';
import { useCharacterActions } from '../../characters/use-character-actions';
import { useCharacterLabels } from '../../characters/use-character-labels';
import { useDiscardWorkflow } from '../../characters/use-discard-workflow';
import { useHeadDialog } from '../../characters/use-head-dialog';
import { useStartCharacterWorkflowMutation } from '../../characters/use-start-character-workflow-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useLocale } from '../../i18n/locale-provider';
import { useCoverUrl } from '../../images/image-url-context';
import { LinkKind } from '../../links/link-kind';
import { LinkScope } from '../../links/link-scope';
import { PluginDisplay } from '../../plugin-display/plugin-display';
import { usePrintCommand } from '../../print/use-print-command';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { characterPrintPath, characterSpellsPrintPath } from '../../routing/app-path';
import { campaignNpcsPath, characterPath, charactersPath, characterWorkflowPath } from '../../routing/app-path';
import {
  optionalParameter,
  textParameter,
  UrlHistory,
  type UrlSchema,
  urlSearchOf,
  useUrlState,
} from '../../routing/url-state';
import { RulesBoundary } from '../../rule-engine/rules-boundary';
import { useRulePack } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { characterPageQuery, characterPageQuery$data } from './__generated__/characterPageQuery.graphql';
import { CharacterSummary } from './character-page.styled';

type SheetAddress = {
  tab: string | null;
  actions: string | null;
  features: string | null;
  entries: string | null;
  section: string | null;
  itemSearch: string;
  items: string | null;
};

const sheetSchema: UrlSchema<SheetAddress> = {
  tab: optionalParameter('tab'),
  actions: optionalParameter('actions'),
  features: optionalParameter('features'),
  entries: optionalParameter('entries'),
  section: optionalParameter('section'),
  itemSearch: textParameter('itemSearch'),
  items: optionalParameter('items'),
};

type CharacterData = NonNullable<characterPageQuery$data['character']>;

type CharacterDetailsProps = {
  campaignId: string | null;
  isSameSystem: boolean;
  character: CharacterData;
};

function isReplacing({ kind, steps }: Workflow): boolean {
  return kind === 'custom' && steps.some((step) => step.kind === 'select-entry');
}

function CharacterDetails({ campaignId, isSameSystem, character }: CharacterDetailsProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const [
    {
      tab,
      actions: actionFilter,
      features: featureFilter,
      entries: entryFilter,
      section: sectionFilter,
      itemSearch,
      items: itemFilter,
    },
    change,
  ] = useUrlState(sheetSchema);
  const onItemSearchChange = useCallback(
    (next: string) => change({ itemSearch: next }, { history: UrlHistory.Replace }),
    [change],
  );
  const onItemFilterChange = (next: string | null) => change({ items: next });
  const onTabChange = (next: string | null) => change({ tab: next });
  const onActionFilterChange = (next: string | null) => change({ actions: next });
  const onFeatureFilterChange = (next: string | null) => change({ features: next });
  const onEntryFilterChange = (next: string | null) => change({ entries: next });
  const onSectionFilterChange = (next: string | null) => change({ section: next });
  const onShowSection = useCallback((next: string) => change({ tab: next, section: null }), [change]);
  const [aliasOffers, setAliasOffers] = useState(0);
  const onOffersAliases = useCallback(() => {
    setAliasOffers((count) => count + 1);
    return () => setAliasOffers((count) => count - 1);
  }, []);
  const showError = useErrorToast();
  const { characterName } = useCharacterLabels();
  const { execute: startWorkflow, isProcessing } = useStartCharacterWorkflowMutation();
  const discard = useDiscardWorkflow();
  const npcPath = campaignId && character.npcArticleId ? campaignNpcsPath(campaignId, character.npcArticleId) : null;
  const listPath = npcPath ?? charactersPath(campaignId);
  const onGone = () => void navigate(listPath);
  const actions = useCharacterActions({
    onGone,
    onRestored: (id) => void navigate(characterPath(campaignId, id)),
  });
  const pack = useRulePack(character.rulePlugin);
  const coverUrl = useCoverUrl(character.images.coverImageId);
  const isDraft = character.status === CharacterStatus.Draft;
  const isFormer = isFormerCharacter(character.status);
  const state = character.state ?? character.draft?.state;
  const values = useMemo(
    () => (state ? characterDraftOf(state, undefined, character.additions) : null),
    [character.additions, state],
  );
  const isHeld = Boolean(character.migrationHold);
  const canStart = character.viewerCanEdit && !isDraft && !isFormer && !character.draft && !isHeld && isSameSystem;
  const workflowPath = characterWorkflowPath(campaignId, character.id);
  const canPrint = character.viewerCanEdit && !isDraft && isSameSystem;

  usePrintCommand({
    id: 'character.print.sheet',
    title: t`Print character sheet`,
    path: canPrint ? characterPrintPath(campaignId, character.id) : null,
    section: AppCommandSection.Character,
  });
  usePrintCommand({
    id: 'character.print.spells',
    title: t`Print spell cards`,
    path: canPrint ? characterSpellsPrintPath(campaignId, character.id) : null,
    section: AppCommandSection.Character,
  });

  const startFlow = useCallback(
    async (workflow: Workflow) => {
      try {
        await startWorkflow({ input: { id: character.id, workflowId: workflow.id } });
        void navigate(workflowPath);
      } catch (error) {
        showError(error);
      }
    },
    [character.id, navigate, showError, startWorkflow, workflowPath],
  );
  const replacing = canStart ? pack?.workflows?.find(isReplacing) : undefined;
  const onStartFlow = useCallback((workflow: Workflow) => void startFlow(workflow), [startFlow]);

  const [sheetHeads, setSheetHeads] = useState(0);
  const onSheetHead = useCallback(() => {
    setSheetHeads((count) => count + 1);
    return () => setSheetHeads((count) => count - 1);
  }, []);

  const { dialog, open: openDialog, close: closeDialog, penRef, menuRef } = useHeadDialog();

  const parts: HeadParts = {
    avatar: (
      <CharacterHeadAvatar
        character={character}
        penRef={penRef}
        onEdit={character.viewerCanEdit ? () => openDialog(CharacterDialog.Images, 'pen') : undefined}
      />
    ),
    name: (
      <HeadNameBar>
        <Heading level={1}>{characterName(character.name)}</Heading>
        <HeadActions>
          <AppThemeScope>
            {canStart && pack && (
              <Suspense fallback={null}>
                <CharacterFlows character={character} pack={pack} isProcessing={isProcessing} onStart={onStartFlow} />
              </Suspense>
            )}
            <CharacterMenu
              character={character}
              campaignId={campaignId}
              actions={actions}
              buttonRef={menuRef}
              onOpenDialog={(next) => openDialog(next, 'menu')}
            />
          </AppThemeScope>
        </HeadActions>
      </HeadNameBar>
    ),
    status: (
      <CharacterSummary>
        <CharacterStatusBadge status={character.status} />
        <CharacterFacts character={character} inCampaign={campaignId !== null} />
      </CharacterSummary>
    ),
    coverUrl,
  };
  const head: Head = { parts, onSheetHead };
  const secretsWithoutSheet = <CharacterSecretsSection character={character} />;
  const themeOfSheetHead = pack?.sheet?.header ? pack.theme : null;

  return (
    <Page
      description={
        <Link to={listPath}>{npcPath ? t`Back to the NPC` : campaignId ? t`All characters` : t`My characters`}</Link>
      }
    >
      {canStart && pack && (
        <Suspense fallback={null}>
          <CharacterFlowCommands character={character} pack={pack} onStart={onStartFlow} />
        </Suspense>
      )}
      {!isSameSystem ? (
        <RuleSystemChanged />
      ) : (
        <>
          {character.viewerCanEdit && <MigrationHoldAlert hold={character.migrationHold} />}
          <CharacterUpgradeAlert character={character} />
          <NpcReturnAlert character={character} actions={actions} onGone={onGone} />
          {character.draft && !isFormer && (
            <Alert
              tone={Tone.Info}
              title={isDraft ? t`This character is not finished yet` : t`There are changes that are not finished yet`}
              description={t`Everything you entered is saved.`}
              action={
                character.viewerCanEdit && (
                  <AlertButtons>
                    {!isDraft && (
                      <Button
                        variant={ButtonVariant.Ghost}
                        disabled={discard.isProcessing}
                        onClick={() => void discard.execute(character.id, character.name ?? null, character.draft!)}
                      >
                        {t`Discard`}
                      </Button>
                    )}
                    {!isHeld && (
                      <Button asChild variant={ButtonVariant.Primary}>
                        <Link to={workflowPath}>{t`Continue`}</Link>
                      </Button>
                    )}
                  </AlertButtons>
                )
              }
            />
          )}
        </>
      )}
      {sheetHeads === 0 && (
        <PluginDisplay theme={themeOfSheetHead}>
          <SheetHead
            layout={fallbackHeadLayout}
            parts={{ avatar: parts.avatar, name: parts.name, status: parts.status }}
            coverUrl={coverUrl}
          />
        </PluginDisplay>
      )}
      {isSameSystem && (
        <HeadContext value={head}>
          <RulesBoundary
            plugin={character.rulePlugin}
            needsClientUpdate={character.rulePluginNeedsClientUpdate}
            storedValues={<StoredCharacterValues character={character} />}
            withoutRules={secretsWithoutSheet}
          >
            {(rules) =>
              values ? (
                <CharacterRulesScope
                  systemId={character.ruleSystem.id}
                  campaign={character.currentCampaign}
                  viewerIsOwner={character.viewerIsOwner}
                  pack={rules.pack}
                  pluginId={rules.pluginId}
                  replacedEntries={rules.replacedEntries}
                >
                  <LinkScope self={{ kind: LinkKind.Character, id: character.id }}>
                    {character.state ? (
                      <Suspense fallback={<Spinner label={t`Loading the character sheet`} />}>
                        <CharacterPlaySheet
                          {...rules}
                          character={character}
                          isPlayable={character.viewerCanEdit && !isFormer}
                          onReplace={replacing && (() => void startFlow(replacing))}
                          isProcessing={isProcessing}
                          activeTab={tab}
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
                          onOffersAliases={onOffersAliases}
                        />
                      </Suspense>
                    ) : (
                      <DetailsEditingProvider value={{ kind: 'readOnly', aliases: character.aliases }}>
                        <CharacterSheet
                          {...rules}
                          character={values}
                          activeTab={tab}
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
                        />
                      </DetailsEditingProvider>
                    )}
                    {character.state ? (
                      <CharacterAdditions character={character} pack={rules.pack} pluginId={rules.pluginId} />
                    ) : (
                      secretsWithoutSheet
                    )}
                  </LinkScope>
                </CharacterRulesScope>
              ) : (
                secretsWithoutSheet
              )
            }
          </RulesBoundary>
        </HeadContext>
      )}
      {aliasOffers === 0 && <CharacterAliases character={character} />}
      <CharacterHistory character={character} />
      <CharacterDialogs character={character} dialog={dialog} actions={actions} onClose={closeDialog} />
    </Page>
  );
}

function CharacterContent({ campaignId, characterId }: { campaignId: string | null; characterId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [sheet] = useUrlState(sheetSchema);
  const data = useRevisitedQuery<characterPageQuery>(
    graphql`
      query characterPageQuery($campaignId: ID!, $characterId: ID!, $inCampaign: Boolean!, $locale: String!) {
        campaign(id: $campaignId) @include(if: $inCampaign) {
          id
          ruleSystem {
            id
          }
        }
        character(id: $characterId) {
          viewerIsOwner
          id
          name
          status
          state
          aliases
          viewerCanEdit
          npcArticleId
          additions {
            entryId
            role
          }
          ...characterAdditions_character
          images {
            coverImageId
          }
          ruleSystem {
            id
          }
          rulePlugin {
            ...useRulePack_plugin
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
          migrationHold {
            ...migrationHoldAlert_hold
          }
          currentCampaign {
            campaignId
            viewerCanOpen
          }
          draft {
            workflowId
            stepId
            state
          }
          ...characterAvatar_character
          ...characterAliases_character
          ...characterUpgradeAlert_character
          ...npcReturnAlert_character
          ...characterFacts_character
          ...characterFlows_character
          ...characterPlaySheet_character
          ...characterMenu_character
          ...storedCharacterValues_character
          ...characterSecretsSection_character
          ...characterHistory_character
          ...characterDialogs_character
        }
      }
    `,
    { campaignId: campaignId ?? '', characterId, inCampaign: campaignId !== null, locale },
  );
  const { campaign, character } = data;

  if (!character || (campaignId && !campaign)) {
    return <ResourceNotFound backTo={charactersPath(campaignId)} backLabel={t`Back to the characters`} />;
  }
  if (campaignId && character.currentCampaign?.campaignId !== campaignId) {
    const path = character.viewerCanEdit
      ? characterPath(null, characterId, urlSearchOf(sheetSchema, sheet))
      : charactersPath(campaignId);
    return <Navigate to={path} replace />;
  }
  return (
    <CharacterDetails
      campaignId={campaignId}
      isSameSystem={!campaign || campaign.ruleSystem.id === character.ruleSystem.id}
      character={character}
    />
  );
}

export function CharacterPage() {
  const { campaignId = null, characterId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CharacterContent key={characterId} campaignId={campaignId} characterId={characterId} />
    </PageQueryBoundary>
  );
}
