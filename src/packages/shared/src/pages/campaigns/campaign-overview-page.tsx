import { useLingui } from '@lingui/react/macro';
import { BookOpen, CalendarDays, LibraryBig, ScrollText, Settings, VenetianMask } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Alert,
  Badge,
  Button,
  ButtonVariant,
  Card,
  CardContent,
  CardHeader,
  Checklist,
  ChecklistItemState,
  ContentArea,
  ControlSize,
  Cover,
  CoverSize,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  DocumentAside,
  DocumentLayout,
  DocumentMain,
  Heading,
  HeadingSize,
  Text,
  TextColor,
  Tone,
} from '@lorewyrm/design-system';

import { toCoverColor } from '../../appearance/appearance-color';
import { deriveNextSteps, NextStepId } from '../../campaigns/next-steps';
import { rhythmDraftOf } from '../../campaigns/rhythm-draft';
import { CampaignRole, useCampaignLabels } from '../../campaigns/use-campaign-labels';
import { useRhythmSummary } from '../../campaigns/use-rhythm-summary';
import { useCoverUrl } from '../../images/image-url-context';
import { MarkdownText } from '../../markdown/markdown-text';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import {
  AppPath,
  campaignArticlesPath,
  campaignMembersPath,
  campaignNpcsPath,
  campaignSessionsPath,
  campaignSettingsPath,
  campaignStoryPath,
  compendiumPath,
  worldPath,
} from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import { BannerMeta, BannerTitle, OverviewActions } from '../worlds/world-overview-page.styled';
import type { campaignOverviewPageQuery } from './__generated__/campaignOverviewPageQuery.graphql';

function CampaignOverview({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { kindLabel, roleLabel } = useCampaignLabels();
  const summarize = useRhythmSummary();
  const data = useRevisitedQuery<campaignOverviewPageQuery>(
    graphql`
      query campaignOverviewPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          kind
          pitch
          startLevel
          viewerRole
          viewerCanEdit
          ruleSystem {
            name
          }
          pendingRuleSystemUpgrade {
            toVersion
          }
          world {
            worldId
            name
            viewerCanView
          }
          party {
            name
            plannedPlayers
          }
          rhythm {
            kind
            slots {
              day
              time
              weeks
            }
          }
          isRhythmChosen
          appearance {
            color
            coverImageId
          }
          sessions {
            id
          }
          membership {
            members {
              role
            }
            invitations {
              role
            }
          }
        }
      }
    `,
    { id: campaignId },
  );
  const coverUrl = useCoverUrl(data.campaign?.appearance.coverImageId);

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const campaign = data.campaign;
  const systemName = campaign.ruleSystem.name;
  const newVersion = campaign.viewerCanEdit ? campaign.pendingRuleSystemUpgrade?.toVersion : undefined;
  const role = roleLabel(campaign.viewerRole);
  const settings = campaignSettingsPath(campaign.id);
  const stepTitles: Record<NextStepId, string> = {
    pitch: t`Write a pitch`,
    cover: t`Add a cover image`,
    rhythm: t`Set the rhythm of your sessions`,
    'invite-players': t`Invite your players`,
    'first-session': t`Plan the first session`,
  };
  const stateLabels: Record<ChecklistItemState, string> = {
    done: t`done`,
    open: t`open`,
    planned: t`coming soon`,
  };
  const steps = deriveNextSteps({
    pitch: campaign.pitch,
    coverImageId: campaign.appearance.coverImageId,
    isRhythmChosen: campaign.isRhythmChosen,
    hasPlayers: [...campaign.membership.members, ...campaign.membership.invitations].some(
      (person) => person.role === CampaignRole.Player,
    ),
    hasSessions: campaign.sessions.length > 0,
  }).map((step) => ({
    id: step.id,
    title: stepTitles[step.id],
    state: step.state,
    stateLabel: stateLabels[step.state],
    action:
      step.state === ChecklistItemState.Open && campaign.viewerCanEdit ? (
        <Button asChild size={ControlSize.Small} variant={ButtonVariant.Ghost}>
          {step.id === NextStepId.InvitePlayers ? (
            <Link to={campaignMembersPath(campaign.id)}>{t`Invite players`}</Link>
          ) : step.id === NextStepId.FirstSession ? (
            <Link to={campaignSessionsPath(campaign.id)}>{t`Open sessions`}</Link>
          ) : (
            <Link to={settings}>{t`Open settings`}</Link>
          )}
        </Button>
      ) : undefined,
  }));

  return (
    <ContentArea>
      <Cover color={toCoverColor(campaign.appearance.color)} imageUrl={coverUrl} size={CoverSize.Banner}>
        <BannerTitle>
          <Heading level={1}>{campaign.name}</Heading>
        </BannerTitle>
        <BannerMeta>
          <Badge>{campaign.world.name}</Badge>
          <Badge>{kindLabel(campaign.kind)}</Badge>
          <Badge>{campaign.ruleSystem.name}</Badge>
          {role && <Badge>{role}</Badge>}
        </BannerMeta>
      </Cover>

      <OverviewActions>
        <Button asChild iconStart={<CalendarDays aria-hidden />}>
          <Link to={campaignSessionsPath(campaign.id)}>{t`Sessions`}</Link>
        </Button>
        <Button asChild iconStart={<ScrollText aria-hidden />}>
          <Link to={campaignStoryPath(campaign.id)}>{t`The story so far`}</Link>
        </Button>
        <Button asChild iconStart={<LibraryBig aria-hidden />}>
          <Link to={compendiumPath(campaign.id)}>{t`Compendium`}</Link>
        </Button>
        <Button asChild iconStart={<VenetianMask aria-hidden />}>
          <Link to={campaignNpcsPath(campaign.id)}>{t`NPCs`}</Link>
        </Button>
        <Button asChild iconStart={<BookOpen aria-hidden />}>
          <Link to={campaignArticlesPath(campaign.id)}>{t`Articles`}</Link>
        </Button>
        {campaign.viewerCanEdit && (
          <Button asChild iconStart={<Settings aria-hidden />}>
            <Link to={settings}>{t`Campaign settings`}</Link>
          </Button>
        )}
      </OverviewActions>

      <DocumentLayout isStacked={!campaign.pitch}>
        <DocumentAside label={t`At a glance`}>
          <Heading level={2} size={HeadingSize.Small}>
            {t`At a glance`}
          </Heading>
          <DescriptionList>
            <DescriptionItem>
              <DescriptionTerm>{t`World`}</DescriptionTerm>
              <DescriptionDetails>
                {campaign.world.viewerCanView ? (
                  <Link to={worldPath(campaign.world.worldId)}>{campaign.world.name}</Link>
                ) : (
                  campaign.world.name
                )}
              </DescriptionDetails>
            </DescriptionItem>
            <DescriptionItem>
              <DescriptionTerm>{t`Rule system`}</DescriptionTerm>
              <DescriptionDetails>{campaign.ruleSystem.name}</DescriptionDetails>
            </DescriptionItem>
            <DescriptionItem>
              <DescriptionTerm>{t`Start level`}</DescriptionTerm>
              <DescriptionDetails>{campaign.startLevel}</DescriptionDetails>
            </DescriptionItem>
            <DescriptionItem>
              <DescriptionTerm>{t`Rhythm`}</DescriptionTerm>
              <DescriptionDetails>{summarize(rhythmDraftOf(campaign.rhythm))}</DescriptionDetails>
            </DescriptionItem>
            <DescriptionItem>
              <DescriptionTerm>{t`Party`}</DescriptionTerm>
              <DescriptionDetails>
                {campaign.party.name ?? t`No party name yet`}
                {campaign.party.plannedPlayers.length > 0 && (
                  <Text color={TextColor.Muted}>{campaign.party.plannedPlayers.join(', ')}</Text>
                )}
              </DescriptionDetails>
            </DescriptionItem>
          </DescriptionList>
        </DocumentAside>
        <DocumentMain>
          {newVersion && (
            <Alert
              tone={Tone.Info}
              title={t`${systemName} ${newVersion} is available`}
              description={t`This campaign keeps the former version of the rules until you change it in the settings.`}
              action={
                <Button asChild>
                  <Link to={settings}>{t`View the change`}</Link>
                </Button>
              }
            />
          )}
          {campaign.pitch && <MarkdownText>{campaign.pitch}</MarkdownText>}
          {steps.some((step) => step.state === ChecklistItemState.Open) && (
            <Card>
              <CardHeader>
                <Heading level={2} size={HeadingSize.Small}>
                  {t`Next steps`}
                </Heading>
              </CardHeader>
              <CardContent>
                <Checklist aria-label={t`Next steps`} items={steps} />
              </CardContent>
            </Card>
          )}
        </DocumentMain>
      </DocumentLayout>
    </ContentArea>
  );
}

export function CampaignOverviewPage() {
  const { campaignId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignOverview campaignId={campaignId} />
    </PageQueryBoundary>
  );
}
