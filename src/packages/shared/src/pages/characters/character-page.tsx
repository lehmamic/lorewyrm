import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, Navigate, useNavigate, useParams } from 'react-router';

import { Alert, Button, ButtonVariant, Tone } from '@dm-tool/design-system';
import type { CharacterDraft, Workflow } from '@dm-tool/system-api';

import { CharacterSheet } from '../../character-sheet/character-sheet';
import { CharacterAliases } from '../../characters/character-aliases';
import { CharacterFacts } from '../../characters/character-facts';
import { CharacterHistory } from '../../characters/character-history';
import { CharacterMenu } from '../../characters/character-menu';
import { CharacterRulesScope } from '../../characters/character-rules-scope';
import { CharacterStatus, isFormerCharacter } from '../../characters/character-status';
import { CharacterStatusBadge } from '../../characters/character-status-badge';
import { RuleSystemChanged } from '../../characters/rule-system-changed';
import { useCharacterActions } from '../../characters/use-character-actions';
import { useCharacterLabels } from '../../characters/use-character-labels';
import { useStartCharacterWorkflowMutation } from '../../characters/use-start-character-workflow-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { LinkKind } from '../../links/link-kind';
import { LinkScope } from '../../links/link-scope';
import { characterPath, charactersPath, characterWorkflowPath } from '../../routing/app-path';
import { RulesBoundary } from '../../rule-engine/rules-boundary';
import { useLocalize } from '../../rule-engine/use-localize';
import { useRulePack } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { characterPageQuery, characterPageQuery$data } from './__generated__/characterPageQuery.graphql';
import { CharacterSummary } from './character-page.styled';

type CharacterData = NonNullable<characterPageQuery$data['character']>;

type CharacterDetailsProps = {
  campaignId: string | null;
  isSameSystem: boolean;
  character: CharacterData;
};

function CharacterDetails({ campaignId, isSameSystem, character }: CharacterDetailsProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const { characterName } = useCharacterLabels();
  const start = useStartCharacterWorkflowMutation();
  const listPath = charactersPath(campaignId);
  const actions = useCharacterActions({
    onGone: () => void navigate(listPath),
    onRestored: (id) => void navigate(characterPath(campaignId, id)),
  });
  const pack = useRulePack(character.rulePlugin);
  const isDraft = character.status === CharacterStatus.Draft;
  const isFormer = isFormerCharacter(character.status);
  const state = character.state ?? character.draft?.state;
  const values = useMemo(() => (state ? (JSON.parse(state) as CharacterDraft) : null), [state]);
  const canStart = character.viewerCanEdit && !isDraft && !isFormer && !character.draft && isSameSystem;
  const flows = canStart ? (pack?.workflows ?? []).filter((workflow) => workflow.kind !== 'create') : [];
  const workflowPath = characterWorkflowPath(campaignId, character.id);

  const startFlow = async (workflow: Workflow) => {
    try {
      await start.execute({ input: { id: character.id, workflowId: workflow.id } });
      void navigate(workflowPath);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Page
      title={characterName(character.name)}
      description={<Link to={listPath}>{campaignId ? t`All characters` : t`My characters`}</Link>}
      actions={
        <>
          {flows.map((workflow) => (
            <Button key={workflow.id} disabled={start.isProcessing} onClick={() => void startFlow(workflow)}>
              {localize(workflow.label)}
            </Button>
          ))}
          <CharacterMenu character={character} actions={actions} />
        </>
      }
    >
      <CharacterSummary>
        <CharacterStatusBadge status={character.status} />
        <CharacterFacts character={character} inCampaign={campaignId !== null} />
      </CharacterSummary>
      {!isSameSystem ? (
        <RuleSystemChanged />
      ) : (
        <>
          {character.draft && !isFormer && (
            <Alert
              tone={Tone.Info}
              title={isDraft ? t`This character is not finished yet` : t`There are changes that are not finished yet`}
              description={t`Everything you entered is saved.`}
              action={
                character.viewerCanEdit && (
                  <Button asChild variant={ButtonVariant.Primary}>
                    <Link to={workflowPath}>{t`Continue`}</Link>
                  </Button>
                )
              }
            />
          )}
          <RulesBoundary plugin={character.rulePlugin}>
            {(rules) =>
              values && (
                <CharacterRulesScope
                  systemId={character.ruleSystem.id}
                  campaign={character.currentCampaign}
                  pack={rules.pack}
                >
                  <LinkScope self={{ kind: LinkKind.Character, id: character.id }}>
                    <CharacterSheet {...rules} character={values} />
                  </LinkScope>
                </CharacterRulesScope>
              )
            }
          </RulesBoundary>
        </>
      )}
      <CharacterAliases character={character} />
      <CharacterHistory character={character} />
    </Page>
  );
}

function CharacterContent({ campaignId, characterId }: { campaignId: string | null; characterId: string }) {
  const { t } = useLingui();
  const data = useLazyLoadQuery<characterPageQuery>(
    graphql`
      query characterPageQuery($campaignId: ID!, $characterId: ID!, $inCampaign: Boolean!) {
        campaign(id: $campaignId) @include(if: $inCampaign) {
          id
          ruleSystem {
            id
          }
        }
        character(id: $characterId) {
          id
          name
          status
          state
          viewerCanEdit
          ruleSystem {
            id
          }
          rulePlugin {
            ...useRulePack_plugin
            ...useRules_plugin
          }
          currentCampaign {
            campaignId
            viewerCanOpen
          }
          draft {
            workflowId
            state
          }
          ...characterAliases_character
          ...characterFacts_character
          ...characterMenu_character
          ...characterHistory_character
        }
      }
    `,
    { campaignId: campaignId ?? '', characterId, inCampaign: campaignId !== null },
    { fetchPolicy: 'store-and-network' },
  );
  const { campaign, character } = data;

  if (!character || (campaignId && !campaign)) {
    return <ResourceNotFound backTo={charactersPath(campaignId)} backLabel={t`Back to the characters`} />;
  }
  if (campaignId && character.currentCampaign?.campaignId !== campaignId) {
    const path = character.viewerCanEdit ? characterPath(null, characterId) : charactersPath(campaignId);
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
