import { useLingui } from '@lingui/react/macro';
import { Plus, UserRound, UserRoundPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { graphql } from 'react-relay';
import { useNavigate, useParams } from 'react-router';

import { Button, ButtonVariant, EmptyState, SegmentedControl } from '@lorewyrm/design-system';

import { AssignCharacterDialog } from '../../characters/assign-character-dialog';
import { CampaignHoldings, holdingsOf } from '../../characters/campaign-holdings';
import { CharacterCard } from '../../characters/character-card';
import { CharacterRulesScope } from '../../characters/character-rules-scope';
import { useCharacterActions } from '../../characters/use-character-actions';
import { useStartCampaignCharacterMutation } from '../../characters/use-start-campaign-character-mutation';
import { useStartCharacterMutation } from '../../characters/use-start-character-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, characterWorkflowPath } from '../../routing/app-path';
import { choiceParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import type { ReplacedEntry } from '../../rule-engine/rule-entries/rule-entry';
import { RulesLoadError } from '../../rule-engine/rules-load-error';
import { RulesNeedUpdate } from '../../rule-engine/rules-need-update';
import { useLocalize } from '../../rule-engine/use-localize';
import { useRulePack, useRulePackFailure } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { CardGrid, Page } from '../page';
import { PageActions } from '../page.styled';
import { PageQueryBoundary } from '../page-query-boundary';
import type {
  campaignCharactersPageQuery,
  campaignCharactersPageQuery$data,
} from './__generated__/campaignCharactersPageQuery.graphql';

const CharactersView = {
  Characters: 'characters' as CharactersView,
  Holdings: 'holdings' as CharactersView,
};
type CharactersView = 'characters' | 'holdings';

const viewSchema: UrlSchema<{ view: CharactersView }> = {
  view: choiceParameter('view', Object.values(CharactersView), CharactersView.Characters),
};

const noReplacedEntries: readonly ReplacedEntry[] = [];

type CampaignData = NonNullable<campaignCharactersPageQuery$data['campaign']>;

function CharacterList({ campaign, onChanged }: { campaign: CampaignData; onChanged: () => void }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const start = useStartCharacterMutation();
  const startForPlayer = useStartCampaignCharacterMutation();
  const actions = useCharacterActions({ onChanged });
  const pack = useRulePack(campaign.rulePlugin);
  const { hasFailed, retry } = useRulePackFailure(campaign.rulePlugin);
  const [isAssigning, setAssigning] = useState(false);
  const createFlow = pack?.workflows?.find((workflow) => workflow.kind === 'create');
  const characters = campaign.characters.filter((character) => !actions.deletedIds.includes(character.id));

  const open = (id: string | undefined) => {
    if (id) {
      void navigate(characterWorkflowPath(campaign.id, id));
    }
  };

  const create = async (workflowId: string) => {
    try {
      if (campaign.viewerCanEdit) {
        const response = await startForPlayer.execute({ input: { campaignId: campaign.id, ownerId: null } });
        open(response.startCampaignCharacter.character?.id);
      } else {
        const response = await start.execute({ input: { campaignId: campaign.id, workflowId } });
        open(response.startCharacter.character?.id);
      }
    } catch (error) {
      showError(error);
    }
  };

  const [{ view }, changeView] = useUrlState(viewSchema);
  const localize = useLocalize();
  const { deletedIds } = actions;
  const holdings = useMemo(
    () => holdingsOf(campaign.characters.filter(({ id }) => !deletedIds.includes(id))),
    [campaign.characters, deletedIds],
  );
  const hasHoldings = pack?.holding !== undefined && campaign.viewerCanEdit && holdings.length > 0;
  const showsHoldings = view === CharactersView.Holdings && hasHoldings;

  const buttons = (
    <>
      <Button iconStart={<UserRoundPlus aria-hidden />} onClick={() => setAssigning(true)}>
        {t`Assign my character`}
      </Button>
      {createFlow && (
        <Button
          variant={ButtonVariant.Primary}
          iconStart={<Plus aria-hidden />}
          isLoading={start.isProcessing || startForPlayer.isProcessing}
          onClick={() => void create(createFlow.id)}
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
      {pack?.holding && holdings.length > 0 && (
        <div>
          <SegmentedControl
            aria-label={t`View`}
            value={showsHoldings ? CharactersView.Holdings : CharactersView.Characters}
            onValueChange={(next) => changeView({ view: next as CharactersView })}
            options={[
              { value: CharactersView.Characters, label: t`Characters` },
              { value: CharactersView.Holdings, label: localize(pack.holding.plural) },
            ]}
          />
        </div>
      )}
      {showsHoldings && pack?.holding ? (
        <CharacterRulesScope
          systemId={campaign.ruleSystem.id}
          campaign={{ campaignId: campaign.id, viewerCanOpen: true }}
          viewerIsOwner={false}
          pack={pack}
          pluginId={null}
          replacedEntries={noReplacedEntries}
        >
          <CampaignHoldings campaignId={campaign.id} characters={holdings} pack={pack} holding={pack.holding} />
        </CharacterRulesScope>
      ) : characters.length > 0 ? (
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
      {isAssigning && (
        <AssignCharacterDialog
          campaign={{ id: campaign.id, name: campaign.name, ruleSystemId: campaign.ruleSystem.id }}
          isProcessing={actions.isAssigning}
          onAssign={(character) =>
            void actions.assign(character, campaign).then((isAssigned) => isAssigned && setAssigning(false))
          }
          onClose={() => setAssigning(false)}
        />
      )}
    </Page>
  );
}

function CampaignCharacters({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const [fetchKey, setFetchKey] = useState(0);
  const data = useRevisitedQuery<campaignCharactersPageQuery>(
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
            ...campaignHoldings_character
          }
        }
      }
    `,
    { id: campaignId },
    { fetchKey },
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
