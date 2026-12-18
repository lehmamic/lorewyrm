import { useLingui } from '@lingui/react/macro';
import { BookOpen, Globe, LayoutDashboard, LibraryBig, Newspaper, Settings, Swords } from 'lucide-react';
import { useDeferredValue } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { CommandEmpty, CommandGroup, CommandItem } from '@dm-tool/design-system';

import { useDebouncedValue } from '../books/use-debounced-value';
import {
  AppPath,
  campaignArticlesPath,
  campaignBooksPath,
  campaignCompendiumPath,
  campaignPath,
  campaignSettingsPath,
} from '../routing/app-path';
import type { commandResultsQuery } from './__generated__/commandResultsQuery.graphql';
import { type CommandTarget, matchTargets } from './command-target';
import { CompendiumHits } from './compendium-hits';
import { parseCommandQuery } from './parse-command-query';

const searchDelay = 150;
const mixedLimit = 5;
const compendiumLimit = 20;

function TargetGroup({
  heading,
  targets,
  onSelect,
}: {
  heading: string;
  targets: readonly CommandTarget[];
  onSelect: (path: string) => void;
}) {
  if (targets.length === 0) {
    return null;
  }

  return (
    <CommandGroup heading={heading}>
      {targets.map(({ path, label, icon }) => (
        <CommandItem key={path} value={path} icon={icon} onSelect={() => onSelect(path)}>
          {label}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

export type CommandResultsProps = {
  campaignId: string | null;
  input: string;
  onSelect: (path: string) => void;
};

export function CommandResults({ campaignId, input, onSelect }: CommandResultsProps) {
  const { t } = useLingui();
  const { myCampaigns } = useLazyLoadQuery<commandResultsQuery>(
    graphql`
      query commandResultsQuery {
        myCampaigns {
          id
          name
          viewerCanEdit
          ruleSystem {
            id
          }
        }
      }
    `,
    {},
    { fetchPolicy: 'store-or-network' },
  );
  const { isCompendium, search } = parseCommandQuery(input);
  const compendiumSearch = useDeferredValue(useDebouncedValue(search, searchDelay));
  const active = myCampaigns.find((campaign) => campaign.id === campaignId);
  const pages: CommandTarget[] = [
    { path: AppPath.Dashboard, label: t`Dashboard`, icon: <LayoutDashboard /> },
    { path: AppPath.Campaigns, label: t`Campaigns`, icon: <Swords /> },
    { path: AppPath.Worlds, label: t`Worldbuilding`, icon: <Globe /> },
    { path: AppPath.Settings, label: t`Settings`, icon: <Settings /> },
  ];
  const modes: CommandTarget[] = active
    ? [
        { path: campaignPath(active.id), label: t`Overview`, icon: <Swords /> },
        { path: campaignCompendiumPath(active.id), label: t`Compendium`, icon: <LibraryBig /> },
        { path: campaignBooksPath(active.id), label: t`Books`, icon: <BookOpen /> },
        ...(active.viewerCanEdit
          ? [
              { path: campaignArticlesPath(active.id), label: t`Articles`, icon: <Newspaper /> },
              { path: campaignSettingsPath(active.id), label: t`Campaign settings`, icon: <Settings /> },
            ]
          : []),
      ]
    : [];
  const campaigns: CommandTarget[] = myCampaigns
    .filter((campaign) => campaign.id !== campaignId)
    .map((campaign) => ({ path: campaignPath(campaign.id), label: campaign.name, icon: <Swords /> }));
  const showHits = active && (isCompendium || search !== '');

  return (
    <>
      {!isCompendium && (
        <>
          {active && <TargetGroup heading={active.name} targets={matchTargets(modes, search)} onSelect={onSelect} />}
          <TargetGroup heading={t`Pages`} targets={matchTargets(pages, search)} onSelect={onSelect} />
          <TargetGroup heading={t`Campaigns`} targets={matchTargets(campaigns, search)} onSelect={onSelect} />
        </>
      )}
      {showHits && (
        <CompendiumHits
          campaignId={active.id}
          systemId={active.ruleSystem.id}
          search={compendiumSearch}
          limit={isCompendium ? compendiumLimit : mixedLimit}
          onSelect={onSelect}
        />
      )}
      <CommandEmpty>
        {isCompendium && !active ? t`Open a campaign to search its compendium.` : t`Nothing found. Try another word.`}
      </CommandEmpty>
    </>
  );
}
