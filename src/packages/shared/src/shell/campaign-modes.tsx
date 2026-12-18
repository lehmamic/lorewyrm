import { useLingui } from '@lingui/react/macro';
import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  LibraryBig,
  Skull,
  Swords,
  UserRound,
  Users,
  VenetianMask,
  Waypoints,
} from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { NavLink } from 'react-router';

import { ContextBarNav, ContextBarNavItem } from '@dm-tool/design-system';

import {
  campaignArticlesPath,
  campaignCharactersPath,
  campaignCompendiumPath,
  campaignEncountersPath,
  campaignMembersPath,
  campaignPath,
  campaignPlanPath,
  campaignSessionsPath,
  campaignStatblocksPath,
} from '../routing/app-path';
import type { campaignModes_campaign$key } from './__generated__/campaignModes_campaign.graphql';

export function CampaignModes({ campaign: campaignRef }: { campaign: campaignModes_campaign$key }) {
  const { t } = useLingui();
  const campaign = useFragment(
    graphql`
      fragment campaignModes_campaign on Campaign {
        id
        viewerCanEdit
      }
    `,
    campaignRef,
  );

  return (
    <ContextBarNav label={t`Campaign modes`}>
      <ContextBarNavItem asChild icon={<LayoutDashboard aria-hidden />}>
        <NavLink to={campaignPath(campaign.id)} end>
          {t`Overview`}
        </NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<CalendarDays aria-hidden />}>
        <NavLink to={campaignSessionsPath(campaign.id)}>{t`Sessions`}</NavLink>
      </ContextBarNavItem>
      {campaign.viewerCanEdit && (
        <ContextBarNavItem asChild icon={<Waypoints aria-hidden />}>
          <NavLink to={campaignPlanPath(campaign.id)}>{t`Plan`}</NavLink>
        </ContextBarNavItem>
      )}
      {campaign.viewerCanEdit && (
        <ContextBarNavItem asChild icon={<Swords aria-hidden />}>
          <NavLink to={campaignEncountersPath(campaign.id)}>{t`Encounters`}</NavLink>
        </ContextBarNavItem>
      )}
      <ContextBarNavItem
        asChild
        icon={campaign.viewerCanEdit ? <BookOpen aria-hidden /> : <VenetianMask aria-hidden />}
      >
        <NavLink to={campaignArticlesPath(campaign.id)}>{campaign.viewerCanEdit ? t`Articles` : t`NPCs`}</NavLink>
      </ContextBarNavItem>
      {campaign.viewerCanEdit && (
        <ContextBarNavItem asChild icon={<Skull aria-hidden />}>
          <NavLink to={campaignStatblocksPath(campaign.id)}>{t`Stat blocks`}</NavLink>
        </ContextBarNavItem>
      )}
      <ContextBarNavItem asChild icon={<LibraryBig aria-hidden />}>
        <NavLink to={campaignCompendiumPath(campaign.id)}>{t`Compendium`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<UserRound aria-hidden />}>
        <NavLink to={campaignCharactersPath(campaign.id)}>{t`Characters`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<Users aria-hidden />}>
        <NavLink to={campaignMembersPath(campaign.id)}>{t`Members`}</NavLink>
      </ContextBarNavItem>
    </ContextBarNav>
  );
}
