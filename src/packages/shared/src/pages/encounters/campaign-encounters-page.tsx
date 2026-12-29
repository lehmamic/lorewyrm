import { useLingui } from '@lingui/react/macro';
import { Lock, Plus, Swords } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Button,
  ButtonVariant,
  ContentArea,
  EmptyState,
  Heading,
  HeadingSize,
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceLayout,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '@lorewyrm/design-system';

import { EncounterBuilder } from '../../encounters/encounter-builder';
import { EncounterList } from '../../encounters/encounter-list';
import { encounterListSchema } from '../../encounters/encounter-list-schema';
import { NewEncounter } from '../../encounters/new-encounter';
import { useLocale } from '../../i18n/locale-provider';
import { NewEntryForm } from '../../new-entry/new-entry-form';
import { newEntryPath } from '../../new-entry/new-entry-url';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, campaignEncountersPath, campaignPath } from '../../routing/app-path';
import { urlSearchOf, useUrlState } from '../../routing/url-state';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignEncountersPageQuery } from './__generated__/campaignEncountersPageQuery.graphql';

type CampaignEncountersProps = { campaignId: string; encounterId: string | null; isCreating: boolean };

function CampaignEncounters({ campaignId, encounterId, isCreating }: CampaignEncountersProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [listState] = useUrlState(encounterListSchema);
  const { campaign } = useRevisitedQuery<campaignEncountersPageQuery>(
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
          ...newEncounter_campaign
        }
      }
    `,
    { id: campaignId, locale },
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  if (!campaign.viewerCanEdit) {
    return (
      <ContentArea>
        <EmptyState
          icon={<Lock />}
          title={t`Only the game masters see the encounters`}
          action={<Link to={campaignPath(campaign.id)}>{t`Back to the campaign`}</Link>}
        />
      </ContentArea>
    );
  }

  const { encounters } = campaign;
  const active = encounters.find(({ id }) => id === encounterId);
  const listSearch = urlSearchOf(encounterListSchema, listState);
  const hasEncounters = encounters.length > 0;

  return (
    <WorkspaceLayout>
      <WorkspaceSidebar aria-labelledby="encounters-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="encounters-heading">
            {t`Encounters`}
          </Heading>
          <WorkspaceSubtitle>
            <Link to={campaignPath(campaign.id)}>{campaign.name}</Link>
          </WorkspaceSubtitle>
        </WorkspaceHeader>
        <Button asChild variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
          <Link to={newEntryPath(campaignEncountersPath(campaign.id), {}, listSearch)}>{t`New encounter`}</Link>
        </Button>
        {hasEncounters && <EncounterList campaignId={campaign.id} encounters={encounters} activeId={encounterId} />}
      </WorkspaceSidebar>
      <WorkspaceContent>
        {isCreating ? (
          <NewEntryForm>
            <PageQueryBoundary>
              <NewEncounter campaign={campaign} />
            </PageQueryBoundary>
          </NewEntryForm>
        ) : active ? (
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
    </WorkspaceLayout>
  );
}

export function CampaignEncountersPage({ isCreating = false }: { isCreating?: boolean }) {
  const { campaignId = '', encounterId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignEncounters key={campaignId} campaignId={campaignId} encounterId={encounterId} isCreating={isCreating} />
    </PageQueryBoundary>
  );
}
