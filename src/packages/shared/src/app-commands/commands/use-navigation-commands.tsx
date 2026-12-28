import { useLingui } from '@lingui/react/macro';
import {
  BookOpen,
  CalendarDays,
  Globe,
  LayoutDashboard,
  Library,
  LibraryBig,
  type LucideIcon,
  Map as MapIcon,
  ScrollText,
  Settings,
  ShieldUser,
  Swords,
  UserRound,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import { useIsAdministrator } from '../../account/use-is-administrator';
import {
  AppPath,
  booksPath,
  campaignCharactersPath,
  campaignMembersPath,
  campaignPath,
  campaignSessionsPath,
  campaignSettingsPath,
  campaignStoryPath,
  compendiumPath,
  worldMembersPath,
  worldPath,
  worldSettingsPath,
  worldWikiPath,
} from '../../routing/app-path';
import { useActiveContext } from '../../routing/use-active-context';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';

export function useNavigationCommands(): AppCommand[] {
  const { t } = useLingui();
  const navigate = useNavigate();
  const isAdministrator = useIsAdministrator();
  const { campaignId, worldId } = useActiveContext();

  return useMemo(() => {
    const goTo = (id: string, title: string, Icon: LucideIcon, path: string | null): AppCommand => ({
      id,
      title,
      section: AppCommandSection.GoTo,
      effect: AppCommandEffect.Show,
      icon: <Icon aria-hidden />,
      parameters: noParameters,
      isAvailable: path !== null,
      run: async () => {
        if (path !== null) {
          await navigate(path);
        }
      },
    });
    const inCampaign = (pathOf: (id: string) => string) => (campaignId ? pathOf(campaignId) : null);
    const inWorld = (pathOf: (id: string) => string) => (worldId ? pathOf(worldId) : null);

    return [
      goTo('navigation.dashboard', t`Go to dashboard`, LayoutDashboard, AppPath.Dashboard),
      goTo('navigation.worlds', t`Go to worlds`, Globe, AppPath.Worlds),
      goTo('navigation.campaigns', t`Go to campaigns`, Swords, AppPath.Campaigns),
      goTo('navigation.characters', t`Go to my characters`, UserRound, AppPath.Characters),
      goTo('navigation.settings', t`Go to settings`, Settings, AppPath.Settings),
      goTo('navigation.admin', t`Go to administration`, ShieldUser, isAdministrator ? AppPath.Admin : null),
      goTo('navigation.compendium', t`Go to the compendium of all rule systems`, LibraryBig, AppPath.Compendium),
      goTo('campaign.overview', t`Go to campaign overview`, MapIcon, inCampaign(campaignPath)),
      goTo('campaign.sessions', t`Go to sessions`, CalendarDays, inCampaign(campaignSessionsPath)),
      goTo('campaign.story', t`Go to the story so far`, ScrollText, inCampaign(campaignStoryPath)),
      goTo('campaign.compendium', t`Go to compendium`, LibraryBig, inCampaign(compendiumPath)),
      goTo('campaign.books', t`Go to books`, Library, inCampaign(booksPath)),
      goTo('campaign.characters', t`Go to campaign characters`, UserRound, inCampaign(campaignCharactersPath)),
      goTo('campaign.members', t`Go to campaign members`, Users, inCampaign(campaignMembersPath)),
      goTo('campaign.settings', t`Go to campaign settings`, Settings, inCampaign(campaignSettingsPath)),
      goTo('world.overview', t`Go to world overview`, MapIcon, inWorld(worldPath)),
      goTo('world.wiki', t`Go to world wiki`, BookOpen, inWorld(worldWikiPath)),
      goTo('world.members', t`Go to world members`, Users, inWorld(worldMembersPath)),
      goTo('world.settings', t`Go to world settings`, Settings, inWorld(worldSettingsPath)),
    ];
  }, [campaignId, isAdministrator, navigate, t, worldId]);
}
