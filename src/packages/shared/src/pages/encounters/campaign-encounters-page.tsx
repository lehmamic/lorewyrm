import { useLingui } from '@lingui/react/macro';
import { Lock, Plus, Swords } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import { Button, ButtonVariant, EmptyState, Heading, HeadingSize } from '@dm-tool/design-system';

import { EncounterBuilder } from '../../encounters/encounter-builder';
import { EncounterList } from '../../encounters/encounter-list';
import { useCreateEncounter } from '../../encounters/use-create-encounter';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useLocale } from '../../i18n/locale-provider';
import { AppPath, campaignEncountersPath, campaignPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageRoot } from '../page.styled';
import { PageQueryBoundary } from '../page-query-boundary';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceRoot,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '../workspace.styled';
import type { campaignEncountersPageQuery } from './__generated__/campaignEncountersPageQuery.graphql';

function CampaignEncounters({ campaignId, encounterId }: { campaignId: string; encounterId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const creation = useCreateEncounter(campaignId);
  const { campaign } = useLazyLoadQuery<campaignEncountersPageQuery>(
    graphql`
      query campaignEncountersPageQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          name
          viewerCanEdit
          encounters {
            id
            title
            ...encounterList_encounter
            ...encounterBuilder_encounter
          }
          ...encounterBuilder_campaign
        }
      }
    `,
    { id: campaignId, locale },
    { fetchPolicy: 'store-and-network' },
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  if (!campaign.viewerCanEdit) {
    return (
      <PageRoot>
        <EmptyState
          icon={<Lock />}
          title={t`Only the game masters see the encounters`}
          action={<Link to={campaignPath(campaign.id)}>{t`Back to the campaign`}</Link>}
        />
      </PageRoot>
    );
  }

  const { encounters } = campaign;
  const active = encounters.find(({ id }) => id === encounterId);
  const hasEncounters = encounters.length > 0;

  return (
    <WorkspaceRoot>
      <WorkspaceSidebar aria-labelledby="encounters-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="encounters-heading">
            {t`Encounters`}
          </Heading>
          <WorkspaceSubtitle>
            <Link to={campaignPath(campaign.id)}>{campaign.name}</Link>
          </WorkspaceSubtitle>
        </WorkspaceHeader>
        <Button
          variant={ButtonVariant.Primary}
          iconStart={<Plus aria-hidden />}
          disabled={creation.isProcessing}
          onClick={() => void creation.create(encounters.map(({ title }) => title)).catch(showError)}
        >
          {t`New encounter`}
        </Button>
        {hasEncounters && <EncounterList campaignId={campaign.id} encounters={encounters} activeId={encounterId} />}
      </WorkspaceSidebar>
      <WorkspaceContent>
        {active ? (
          <EncounterBuilder key={active.id} encounter={active} campaign={campaign} />
        ) : encounterId ? (
          <EmptyState
            icon={<Swords />}
            title={t`This encounter no longer exists`}
            action={<Link to={campaignEncountersPath(campaign.id)}>{t`All encounters`}</Link>}
          />
        ) : (
          <EmptyState
            icon={<Swords />}
            title={hasEncounters ? t`Pick an encounter` : t`No encounters yet`}
            description={
              hasEncounters
                ? t`Choose an encounter in the list to see who takes part and how hard it is.`
                : t`Put monsters, stat blocks and NPCs together and see how hard it is for your party.`
            }
          />
        )}
      </WorkspaceContent>
    </WorkspaceRoot>
  );
}

export function CampaignEncountersPage() {
  const { campaignId = '', encounterId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignEncounters key={campaignId} campaignId={campaignId} encounterId={encounterId} />
    </PageQueryBoundary>
  );
}
