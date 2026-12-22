import { useLingui } from '@lingui/react/macro';
import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  LibraryBig,
  UserRound,
  Users,
  VenetianMask,
  Waypoints,
} from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { Link, NavLink } from 'react-router';

import { ContextBarNav, ContextBarNavItem } from '@lorewyrm/design-system';

import {
  campaignArticlesPath,
  campaignCharactersPath,
  campaignMembersPath,
  campaignNpcsPath,
  campaignPath,
  campaignPlanPath,
  campaignSessionsPath,
  compendiumPath,
} from '../routing/app-path';
import type { campaignModes_campaign$key } from './__generated__/campaignModes_campaign.graphql';
import { useIsPlanning } from './use-planning-area';

export function CampaignModes({ campaign: campaignRef }: { campaign: campaignModes_campaign$key }) {
  const { t } = useLingui();
  const isPlanning = useIsPlanning();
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
      {campaign.viewerCanEdit ? (
        <ContextBarNavItem asChild icon={<Waypoints aria-hidden />}>
          <Link to={campaignPlanPath(campaign.id)} aria-current={isPlanning ? 'true' : undefined}>
            {t`Plan`}
          </Link>
        </ContextBarNavItem>
      ) : (
        <>
          <ContextBarNavItem asChild icon={<VenetianMask aria-hidden />}>
            <NavLink to={campaignNpcsPath(campaign.id)}>{t`NPCs`}</NavLink>
          </ContextBarNavItem>
          <ContextBarNavItem asChild icon={<BookOpen aria-hidden />}>
            <NavLink to={campaignArticlesPath(campaign.id)}>{t`Articles`}</NavLink>
          </ContextBarNavItem>
        </>
      )}
      <ContextBarNavItem asChild icon={<LibraryBig aria-hidden />}>
        <NavLink to={compendiumPath(campaign.id)}>{t`Compendium`}</NavLink>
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
