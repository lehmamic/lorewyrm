import { useLingui } from '@lingui/react/macro';
import { Plus, UserRound, UserRoundPlus } from 'lucide-react';
import { useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate, useParams } from 'react-router';

import { Button, ButtonVariant, EmptyState } from '@lorewyrm/design-system';

import { AssignCharacterDialog } from '../../characters/assign-character-dialog';
import { CharacterCard } from '../../characters/character-card';
import { NewCampaignCharacterDialog } from '../../characters/new-campaign-character-dialog';
import { useCharacterActions } from '../../characters/use-character-actions';
import { useStartCampaignCharacterMutation } from '../../characters/use-start-campaign-character-mutation';
import { useStartCharacterMutation } from '../../characters/use-start-character-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { AppPath, characterWorkflowPath } from '../../routing/app-path';
import { RulesLoadError } from '../../rule-engine/rules-load-error';
import { RulesNeedUpdate } from '../../rule-engine/rules-need-update';
import { useRulePack, useRulePackFailure } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { CardGrid, Page } from '../page';
import { PageActions } from '../page.styled';
import { PageQueryBoundary } from '../page-query-boundary';
import type {
  campaignCharactersPageQuery,
  campaignCharactersPageQuery$data,
} from './__generated__/campaignCharactersPageQuery.graphql';

type CampaignData = NonNullable<campaignCharactersPageQuery$data['campaign']>;

const PageDialog = {
  Create: 'create' as PageDialog,
  Assign: 'assign' as PageDialog,
};
type PageDialog = 'create' | 'assign';

function CharacterList({ campaign, onChanged }: { campaign: CampaignData; onChanged: () => void }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const start = useStartCharacterMutation();
  const startForPlayer = useStartCampaignCharacterMutation();
  const actions = useCharacterActions({ onChanged });
  const pack = useRulePack(campaign.rulePlugin);
  const { hasFailed, retry } = useRulePackFailure(campaign.rulePlugin);
  const [dialog, setDialog] = useState<PageDialog | null>(null);
  const createFlow = pack?.workflows?.find((workflow) => workflow.kind === 'create');
  const characters = campaign.characters.filter((character) => !actions.deletedIds.includes(character.id));
  const closeDialog = () => setDialog(null);

  const open = (id: string | undefined) => {
    if (id) {
      void navigate(characterWorkflowPath(campaign.id, id));
    }
  };

  const create = async (workflowId: string) => {
    try {
      const response = await start.execute({ input: { campaignId: campaign.id, workflowId } });
      open(response.startCharacter.character?.id);
    } catch (error) {
      showError(error);
    }
  };

  const createForPlayer = async (ownerId: string | null) => {
    try {
      const response = await startForPlayer.execute({ input: { campaignId: campaign.id, ownerId } });
      open(response.startCampaignCharacter.character?.id);
    } catch (error) {
      showError(error);
    }
  };

  const buttons = (
    <>
      <Button iconStart={<UserRoundPlus aria-hidden />} onClick={() => setDialog(PageDialog.Assign)}>
        {t`Assign my character`}
      </Button>
      {createFlow && (
        <Button
          variant={ButtonVariant.Primary}
          iconStart={<Plus aria-hidden />}
          isLoading={start.isProcessing}
          onClick={() => (campaign.viewerCanEdit ? setDialog(PageDialog.Create) : void create(createFlow.id))}
        >
          {t`Create character`}
        </Button>
      )}
    </>
  );

  return (
    <Page title={t`Characters`} description={campaign.name} actions={characters.length > 0 ? buttons : undefined}>
      {campaign.rulePluginNeedsClientUpdate && <RulesNeedUpdate />}
      {hasFailed && <RulesLoadError onRetry={retry} />}
      {characters.length > 0 ? (
        <CardGrid role="list" aria-label={t`Characters`}>
          {characters.map((character) => (
            <CharacterCard key={character.id} character={character} campaignId={campaign.id} actions={actions} />
          ))}
        </CardGrid>
      ) : (
        <EmptyState
          icon={<UserRound />}
          title={t`No characters yet`}
          description={
            createFlow
              ? t`Create the first character. You can stop at any step and continue later.`
              : pack === undefined || campaign.rulePluginNeedsClientUpdate
                ? undefined
                : t`The rule system of this campaign cannot create characters yet.`
          }
          action={<PageActions>{buttons}</PageActions>}
        />
      )}
      {dialog === PageDialog.Create && (
        <NewCampaignCharacterDialog
          campaignId={campaign.id}
          isProcessing={startForPlayer.isProcessing}
          onCreate={(ownerId) => void createForPlayer(ownerId)}
          onClose={closeDialog}
        />
      )}
      {dialog === PageDialog.Assign && (
        <AssignCharacterDialog
          campaign={{ id: campaign.id, name: campaign.name, ruleSystemId: campaign.ruleSystem.id }}
          isProcessing={actions.isAssigning}
          onAssign={(character) =>
            void actions.assign(character, campaign).then((isAssigned) => isAssigned && closeDialog())
          }
          onClose={closeDialog}
        />
      )}
    </Page>
  );
}

function CampaignCharacters({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const [fetchKey, setFetchKey] = useState(0);
  const data = useLazyLoadQuery<campaignCharactersPageQuery>(
    graphql`
      query campaignCharactersPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
          ruleSystem {
            id
          }
          rulePlugin {
            ...useRulePack_plugin
          }
          rulePluginNeedsClientUpdate
          characters {
            id
            ...characterCard_character
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-and-network', fetchKey },
  );

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  return <CharacterList campaign={data.campaign} onChanged={() => setFetchKey((key) => key + 1)} />;
}

export function CampaignCharactersPage() {
  const { campaignId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignCharacters key={campaignId} campaignId={campaignId} />
    </PageQueryBoundary>
  );
}
