import { useLingui } from '@lingui/react/macro';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { Fragment } from 'react';
import { graphql } from 'react-relay';
import { useNavigate } from 'react-router';

import {
  Badge,
  Cover,
  CoverSize,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@lorewyrm/design-system';

import { toCoverColor } from '../appearance/appearance-color';
import { groupByWorld } from '../campaigns/group-by-world';
import { useCampaignLabels } from '../campaigns/use-campaign-labels';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { AppPath, campaignPath } from '../routing/app-path';
import type { campaignSwitcherQuery } from './__generated__/campaignSwitcherQuery.graphql';
import { CampaignModes } from './campaign-modes';
import { SwitcherEmpty, SwitcherEntry, SwitcherName, SwitcherTrigger } from './context-switcher.styled';

export function CampaignSwitcher({ activeId }: { activeId: string | null }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { roleLabel } = useCampaignLabels();
  const data = useRevisitedQuery<campaignSwitcherQuery>(
    graphql`
      query campaignSwitcherQuery {
        myCampaigns {
          id
          name
          ...campaignModes_campaign
          viewerRole
          appearance {
            color
          }
          world {
            worldId
            name
          }
        }
      }
    `,
    {},
  );
  const active = data.myCampaigns.find((campaign) => campaign.id === activeId);

  if (data.myCampaigns.length === 0) {
    return <SwitcherEmpty>{t`No campaign yet`}</SwitcherEmpty>;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SwitcherTrigger type="button" aria-label={t`Switch campaign`}>
            {active && <Cover color={toCoverColor(active.appearance.color)} size={CoverSize.Dot} />}
            <SwitcherName>{active ? active.name : t`Choose a campaign`}</SwitcherName>
            <ChevronsUpDown aria-hidden />
          </SwitcherTrigger>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {groupByWorld(data.myCampaigns).map((group, index) => (
            <Fragment key={group.world.worldId}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuLabel>{group.world.name}</DropdownMenuLabel>
                {group.campaigns.map((campaign) => {
                  const role = roleLabel(campaign.viewerRole);
                  const isActive = campaign.id === activeId;

                  return (
                    <DropdownMenuItem
                      key={campaign.id}
                      icon={<Cover color={toCoverColor(campaign.appearance.color)} size={CoverSize.Dot} />}
                      aria-current={isActive ? 'true' : undefined}
                      onSelect={() => void navigate(campaignPath(campaign.id))}
                    >
                      <SwitcherEntry>
                        <SwitcherName>{campaign.name}</SwitcherName>
                        {role && <Badge>{role}</Badge>}
                        {isActive && <Check aria-label={t`Active`} />}
                      </SwitcherEntry>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </Fragment>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem icon={<Plus aria-hidden />} onSelect={() => void navigate(AppPath.NewCampaign)}>
            {t`New campaign`}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {active && <CampaignModes campaign={active} />}
    </>
  );
}
