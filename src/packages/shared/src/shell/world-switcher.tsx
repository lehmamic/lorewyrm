import { useLingui } from '@lingui/react/macro';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { graphql } from 'react-relay';
import { useNavigate } from 'react-router';

import {
  Cover,
  CoverSize,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@lorewyrm/design-system';

import { toCoverColor } from '../appearance/appearance-color';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { AppPath, worldPath } from '../routing/app-path';
import type { worldSwitcherQuery } from './__generated__/worldSwitcherQuery.graphql';
import { SwitcherEmpty, SwitcherEntry, SwitcherName, SwitcherTrigger } from './context-switcher.styled';
import { WorldModes } from './world-modes';

export function WorldSwitcher({ activeId }: { activeId: string | null }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const data = useRevisitedQuery<worldSwitcherQuery>(
    graphql`
      query worldSwitcherQuery {
        myWorlds {
          id
          name
          ...worldModes_world
          appearance {
            color
          }
        }
      }
    `,
    {},
  );
  const active = data.myWorlds.find((world) => world.id === activeId);

  if (data.myWorlds.length === 0) {
    return <SwitcherEmpty>{t`No world yet`}</SwitcherEmpty>;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SwitcherTrigger type="button" aria-label={t`Switch world`}>
            {active && <Cover color={toCoverColor(active.appearance.color)} size={CoverSize.Dot} />}
            <SwitcherName>{active ? active.name : t`Choose a world`}</SwitcherName>
            <ChevronsUpDown aria-hidden />
          </SwitcherTrigger>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {data.myWorlds.map((world) => {
            const isActive = world.id === activeId;

            return (
              <DropdownMenuItem
                key={world.id}
                icon={<Cover color={toCoverColor(world.appearance.color)} size={CoverSize.Dot} />}
                aria-current={isActive ? 'true' : undefined}
                onSelect={() => void navigate(worldPath(world.id))}
              >
                <SwitcherEntry>
                  <SwitcherName>{world.name}</SwitcherName>
                  {isActive && <Check aria-label={t`Active`} />}
                </SwitcherEntry>
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem icon={<Plus aria-hidden />} onSelect={() => void navigate(AppPath.NewWorld)}>
            {t`New world`}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {active && <WorldModes world={active} />}
    </>
  );
}
