import { useLingui } from '@lingui/react/macro';
import { BookOpen, Skull, Swords, VenetianMask, Waypoints } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { NavLink } from 'react-router';

import { ContextBarNavItem, ContextBarSubNav } from '@lorewyrm/design-system';

import {
  campaignArticlesPath,
  campaignEncountersPath,
  campaignNpcsPath,
  campaignPlanPath,
  campaignStatblocksPath,
} from '../routing/app-path';
import type { campaignPlanNavigationQuery } from './__generated__/campaignPlanNavigationQuery.graphql';

export function CampaignPlanNavigation({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { campaign } = useLazyLoadQuery<campaignPlanNavigationQuery>(
    graphql`
      query campaignPlanNavigationQuery($id: ID!) {
        campaign(id: $id) {
          id
          viewerCanEdit
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );

  if (!campaign?.viewerCanEdit) {
    return null;
  }

  return (
    <ContextBarSubNav label={t`Planning`}>
      <ContextBarNavItem asChild icon={<Waypoints aria-hidden />}>
        <NavLink to={campaignPlanPath(campaign.id)}>{t`Plots & scenes`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<VenetianMask aria-hidden />}>
        <NavLink to={campaignNpcsPath(campaign.id)}>{t`NPCs`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<Skull aria-hidden />}>
        <NavLink to={campaignStatblocksPath(campaign.id)}>{t`Stat blocks`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<BookOpen aria-hidden />}>
        <NavLink to={campaignArticlesPath(campaign.id)}>{t`Articles`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<Swords aria-hidden />}>
        <NavLink to={campaignEncountersPath(campaign.id)}>{t`Encounters`}</NavLink>
      </ContextBarNavItem>
    </ContextBarSubNav>
  );
}
