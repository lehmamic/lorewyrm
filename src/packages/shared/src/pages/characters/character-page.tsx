import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useNavigate, useParams } from 'react-router';

import { Alert, Button, ButtonVariant, Tone } from '@dm-tool/design-system';
import type { CharacterDraft, Workflow } from '@dm-tool/system-api';

import { CharacterSheet } from '../../character-sheet/character-sheet';
import { CharacterStatus } from '../../characters/character-status';
import { useStartCharacterWorkflowMutation } from '../../characters/use-start-character-workflow-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { campaignCharactersPath, characterWorkflowPath } from '../../routing/app-path';
import { CampaignRulesBoundary } from '../../rule-engine/campaign-rules-boundary';
import { useLocalize } from '../../rule-engine/use-localize';
import { useRulePack } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { characterPageQuery, characterPageQuery$data } from './__generated__/characterPageQuery.graphql';
import { RuleSystemChanged } from './rule-system-changed';

type CampaignData = NonNullable<characterPageQuery$data['campaign']>;
type CharacterData = NonNullable<characterPageQuery$data['character']>;

function CharacterDetails({ campaign, character }: { campaign: CampaignData; character: CharacterData }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const start = useStartCharacterWorkflowMutation();
  const pack = useRulePack(campaign);
  const isDraft = character.status === CharacterStatus.Draft;
  const state = character.state ?? character.draft?.state;
  const values = useMemo(() => (state ? (JSON.parse(state) as CharacterDraft) : null), [state]);
  const isSameSystem = campaign.ruleSystem.id === character.ruleSystemId;
  const canStart = character.viewerCanEdit && !isDraft && !character.draft && isSameSystem;
  const flows = canStart ? (pack?.workflows ?? []).filter((workflow) => workflow.kind !== 'create') : [];
  const workflowPath = characterWorkflowPath(campaign.id, character.id);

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
      title={character.name ?? t`Unnamed character`}
      description={<Link to={campaignCharactersPath(campaign.id)}>{t`All characters`}</Link>}
      actions={
        flows.length > 0
          ? flows.map((workflow) => (
              <Button key={workflow.id} disabled={start.isProcessing} onClick={() => void startFlow(workflow)}>
                {localize(workflow.label)}
              </Button>
            ))
          : undefined
      }
    >
      {!isSameSystem ? (
        <RuleSystemChanged />
      ) : (
        <>
          {character.draft && (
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
          <CampaignRulesBoundary campaign={campaign}>
            {(rules) => values && <CharacterSheet {...rules} character={values} />}
          </CampaignRulesBoundary>
        </>
      )}
    </Page>
  );
}

function CharacterContent({ campaignId, characterId }: { campaignId: string; characterId: string }) {
  const { t } = useLingui();
  const data = useLazyLoadQuery<characterPageQuery>(
    graphql`
      query characterPageQuery($campaignId: ID!, $characterId: ID!) {
        campaign(id: $campaignId) {
          id
          ruleSystem {
            id
          }
          ...useRulePack_campaign
          ...useCampaignRules_campaign
        }
        character(id: $characterId) {
          id
          campaignId
          ruleSystemId
          name
          status
          state
          viewerCanEdit
          draft {
            workflowId
            state
          }
        }
      }
    `,
    { campaignId, characterId },
    { fetchPolicy: 'store-and-network' },
  );
  const { campaign, character } = data;

  if (!campaign || character?.campaignId !== campaign.id) {
    return <ResourceNotFound backTo={campaignCharactersPath(campaignId)} backLabel={t`Back to the characters`} />;
  }
  return <CharacterDetails campaign={campaign} character={character} />;
}

export function CharacterPage() {
  const { campaignId = '', characterId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CharacterContent key={characterId} campaignId={campaignId} characterId={characterId} />
    </PageQueryBoundary>
  );
}
