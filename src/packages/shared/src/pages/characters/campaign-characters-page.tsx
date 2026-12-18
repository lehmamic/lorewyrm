import { useLingui } from '@lingui/react/macro';
import { Plus, UserRound } from 'lucide-react';
import { useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate, useParams } from 'react-router';

import { Button, ButtonVariant, EmptyState } from '@dm-tool/design-system';

import { CharacterCard } from '../../characters/character-card';
import { useDeleteCharacterMutation } from '../../characters/use-delete-character-mutation';
import { useRestoreCharacterMutation } from '../../characters/use-restore-character-mutation';
import { useStartCharacterMutation } from '../../characters/use-start-character-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { AppPath, characterWorkflowPath } from '../../routing/app-path';
import { useRulePack } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { CardGrid, Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type {
  campaignCharactersPageQuery,
  campaignCharactersPageQuery$data,
} from './__generated__/campaignCharactersPageQuery.graphql';

type CampaignData = NonNullable<campaignCharactersPageQuery$data['campaign']>;

function CharacterList({ campaign, onChanged }: { campaign: CampaignData; onChanged: () => void }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const start = useStartCharacterMutation();
  const remove = useDeleteCharacterMutation();
  const restore = useRestoreCharacterMutation();
  const pack = useRulePack(campaign);
  const [deleted, setDeleted] = useState<string[]>([]);
  const createFlow = pack?.workflows?.find((workflow) => workflow.kind === 'create');
  const characters = campaign.characters.filter((character) => !deleted.includes(character.id));

  const create = async (workflowId: string) => {
    try {
      const response = await start.execute({ input: { campaignId: campaign.id, workflowId } });
      const id = response.startCharacter.character?.id;
      if (id) {
        void navigate(characterWorkflowPath(campaign.id, id));
      }
    } catch (error) {
      showError(error);
    }
  };

  const undoDelete = async (id: string) => {
    try {
      await restore.execute({ id });
      setDeleted((ids) => ids.filter((candidate) => candidate !== id));
      onChanged();
    } catch (error) {
      showError(error);
    }
  };

  const deleteAtOnce = async (id: string, name: string) => {
    setDeleted((ids) => [...ids, id]);
    try {
      await remove.execute({ id });
      showUndo({ title: t`Deleted ${name}`, onUndo: () => void undoDelete(id) });
    } catch (error) {
      setDeleted((ids) => ids.filter((candidate) => candidate !== id));
      showError(error);
    }
  };

  const createButton = createFlow && (
    <Button
      variant={ButtonVariant.Primary}
      iconStart={<Plus aria-hidden />}
      isLoading={start.isProcessing}
      onClick={() => void create(createFlow.id)}
    >
      {t`Create character`}
    </Button>
  );

  return (
    <Page title={t`Characters`} description={campaign.name} actions={characters.length > 0 ? createButton : undefined}>
      {characters.length > 0 ? (
        <CardGrid role="list" aria-label={t`Characters`}>
          {characters.map((character) => (
            <CharacterCard
              key={character.id}
              character={character}
              campaignId={campaign.id}
              onDelete={(id, name) => void deleteAtOnce(id, name)}
            />
          ))}
        </CardGrid>
      ) : (
        <EmptyState
          icon={<UserRound />}
          title={t`No characters yet`}
          description={
            createFlow
              ? t`Create the first character. You can stop at any step and continue later.`
              : t`The rule system of this campaign cannot create characters yet.`
          }
          action={createButton}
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
          characters {
            id
            ...characterCard_character
          }
          ...useRulePack_campaign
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
