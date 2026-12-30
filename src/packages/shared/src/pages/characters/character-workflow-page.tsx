import { useLingui } from '@lingui/react/macro';
import { useMemo, useState } from 'react';
import { graphql } from 'react-relay';
import { Link, Navigate, useNavigate, useParams } from 'react-router';

import { Alert, toast, Tone } from '@lorewyrm/design-system';

import { AdditionsProvider } from '../../characters/additions-context';
import { characterDraftOf } from '../../characters/character-draft-of';
import { CharacterHeadAvatar } from '../../characters/character-head';
import { CharacterRulesScope } from '../../characters/character-rules-scope';
import { DraftPictures } from '../../characters/draft-pictures';
import { DraftPlayerField } from '../../characters/draft-player-field';
import { RuleSystemChanged } from '../../characters/rule-system-changed';
import { useServerWorkflowSaving } from '../../characters/use-server-workflow-saving';
import { useLocale } from '../../i18n/locale-provider';
import { useCoverUrl } from '../../images/image-url-context';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { campaignNpcsPath, characterPath, charactersPath, characterWorkflowPath } from '../../routing/app-path';
import { type LoadedRules, RulesBoundary } from '../../rule-engine/rules-boundary';
import { useLocalize } from '../../rule-engine/use-localize';
import { useRulePack } from '../../rule-engine/use-rule-pack';
import type { CreationHost } from '../../workflows/creation-host';
import { StepInputsProvider, useStepInputsOf } from '../../workflows/step-inputs';
import { WorkflowRunner } from '../../workflows/workflow-runner';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type {
  characterWorkflowPageQuery,
  characterWorkflowPageQuery$data,
} from './__generated__/characterWorkflowPageQuery.graphql';

type CharacterData = NonNullable<characterWorkflowPageQuery$data['character']>;
type DraftData = NonNullable<CharacterData['draft']>;

type DraftProps = { campaignId: string | null; character: CharacterData; draft: DraftData };

function isLevelOfCreation({ state }: CharacterData, { previousLevel }: DraftData): boolean {
  return !state && Boolean(previousLevel);
}

function useCreationHost(campaignId: string | null, character: CharacterData): CreationHost {
  const { t } = useLingui();
  const navigate = useNavigate();
  const coverUrl = useCoverUrl(character.images.coverImageId);
  const npcPath = campaignId && character.npcArticleId ? campaignNpcsPath(campaignId, character.npcArticleId) : null;
  const playedIn = character.viewerCanChangeOwner && !character.npcArticleId ? character.currentCampaign : null;

  return {
    coverUrl,
    renderAvatar: (onEdit) => (
      <CharacterHeadAvatar character={character} editLabel={t`Change name and picture`} onEdit={onEdit} />
    ),
    renderPictures: (save) => <DraftPictures character={character} save={save} />,
    renderPlayer: playedIn
      ? (runAfterSave) => (
          <DraftPlayerField
            characterId={character.id}
            campaignId={playedIn.campaignId}
            ownerId={character.owner?.userId ?? null}
            runAfterSave={runAfterSave}
          />
        )
      : undefined,
    close: (name) => {
      toast({ title: name ? t`The draft of ${name} is saved.` : t`The draft is saved.`, tone: Tone.Success });
      void navigate(npcPath ?? charactersPath(campaignId));
    },
  };
}

function DraftRunner({ campaignId, character, draft, pack, pluginId }: DraftProps & LoadedRules) {
  const { t } = useLingui();
  const creation = useCreationHost(campaignId, character);
  const { additions } = character;
  const values = useMemo(() => characterDraftOf(draft.state, undefined, additions), [additions, draft.state]);
  const base = character.state ?? draft.previousLevel;
  const levelKey = `${draft.workflowId} ${values.level}`;
  const [shown, setShown] = useState({ levelKey, hasChanged: false });
  if (shown.levelKey !== levelKey) {
    setShown({ levelKey, hasChanged: true });
  }
  const finished = useMemo(() => (base ? characterDraftOf(base, undefined, additions) : null), [additions, base]);
  const inputs = useStepInputsOf(pack, character.ruleOptions, draft.kept);
  const { locale } = useLocale();
  const saving = useServerWorkflowSaving(character.id, character.stateVersion, locale, values.level);
  const workflow = pack.workflows?.find((candidate) => candidate.id === draft.workflowId);

  if (!workflow) {
    return (
      <Alert
        tone={Tone.Warning}
        title={t`The rule system no longer offers this flow`}
        description={t`What you entered is kept.`}
      />
    );
  }
  return (
    <StepInputsProvider value={inputs}>
      <AdditionsProvider value={additions}>
        <WorkflowRunner
          key={levelKey}
          saving={saving}
          workflow={workflow}
          pack={pack}
          pluginId={pluginId}
          name={character.name ?? null}
          savedStepId={draft.stepId}
          character={values}
          finished={finished}
          creation={creation}
          isLevelOfCreation={isLevelOfCreation(character, draft)}
          hasChangedLevel={shown.hasChanged}
        />
      </AdditionsProvider>
    </StepInputsProvider>
  );
}

type CharacterWorkflowProps = DraftProps & { isSameSystem: boolean };

function CharacterWorkflow({ campaignId, isSameSystem, character, draft }: CharacterWorkflowProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const pack = useRulePack(character.rulePlugin);
  const workflow = isSameSystem ? pack?.workflows?.find((candidate) => candidate.id === draft.workflowId) : undefined;

  const isTitledByHead =
    (workflow?.kind === 'create' || (workflow !== undefined && isLevelOfCreation(character, draft))) &&
    !character.rulePluginNeedsClientUpdate;
  const name = character.name ?? t`Unnamed character`;
  const link = <Link to={characterPath(campaignId, character.id)}>{isTitledByHead ? t`Character page` : name}</Link>;
  const head = isTitledByHead
    ? { description: link }
    : { title: workflow ? localize(workflow.label) : name, description: link };

  return (
    <Page {...head}>
      {isSameSystem ? (
        <RulesBoundary plugin={character.rulePlugin} needsClientUpdate={character.rulePluginNeedsClientUpdate}>
          {(rules) => (
            <CharacterRulesScope
              systemId={character.ruleSystem.id}
              campaign={character.currentCampaign}
              viewerIsOwner={character.viewerIsOwner}
              pack={rules.pack}
              pluginId={rules.pluginId}
              replacedEntries={rules.replacedEntries}
            >
              <DraftRunner campaignId={campaignId} character={character} draft={draft} {...rules} />
            </CharacterRulesScope>
          )}
        </RulesBoundary>
      ) : (
        <RuleSystemChanged />
      )}
    </Page>
  );
}

function CharacterWorkflowContent({ campaignId, characterId }: { campaignId: string | null; characterId: string }) {
  const { t } = useLingui();
  const data = useFreshQuery<characterWorkflowPageQuery>(
    graphql`
      query characterWorkflowPageQuery($campaignId: ID!, $characterId: ID!, $inCampaign: Boolean!) {
        campaign(id: $campaignId) @include(if: $inCampaign) {
          id
          ruleSystem {
            id
          }
        }
        character(id: $characterId) {
          viewerIsOwner
          id
          ruleSystem {
            id
          }
          rulePlugin {
            ...useRulePack_plugin
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
          currentCampaign {
            campaignId
            viewerCanOpen
          }
          name
          viewerCanEdit
          viewerCanChangeOwner
          npcArticleId
          owner {
            userId
          }
          images {
            coverImageId
          }
          ...characterAvatar_character
          ...characterImagesDialog_character
          state
          stateVersion
          migrationHold {
            reason
          }
          draft {
            workflowId
            stepId
            state
            kept
            previousLevel
          }
          ruleOptions {
            optionId
            isEnabled
          }
          additions {
            entryId
            role
            note
            isFromGameMaster
          }
        }
      }
    `,
    { campaignId: campaignId ?? '', characterId, inCampaign: campaignId !== null },
  );
  const { campaign, character } = data;

  if (!character || (campaignId && !campaign)) {
    return <ResourceNotFound backTo={charactersPath(campaignId)} backLabel={t`Back to the characters`} />;
  }
  if (campaignId && character.currentCampaign?.campaignId !== campaignId) {
    return <Navigate to={characterWorkflowPath(null, characterId)} replace />;
  }
  if (!character.draft || !character.viewerCanEdit || character.migrationHold) {
    return <Navigate to={characterPath(campaignId, characterId)} replace />;
  }
  return (
    <CharacterWorkflow
      campaignId={campaignId}
      isSameSystem={!campaign || campaign.ruleSystem.id === character.ruleSystem.id}
      character={character}
      draft={character.draft}
    />
  );
}

export function CharacterWorkflowPage() {
  const { campaignId = null, characterId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CharacterWorkflowContent key={characterId} campaignId={campaignId} characterId={characterId} />
    </PageQueryBoundary>
  );
}
