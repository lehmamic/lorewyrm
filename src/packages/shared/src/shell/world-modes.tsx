import { useLingui } from '@lingui/react/macro';
import { BookOpen, LayoutDashboard, Users } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { NavLink } from 'react-router';

import { ContextBarNav, ContextBarNavItem } from '@lorewyrm/design-system';

import { worldMembersPath, worldPath, worldWikiPath } from '../routing/app-path';
import type { worldModes_world$key } from './__generated__/worldModes_world.graphql';

export function WorldModes({ world: worldRef }: { world: worldModes_world$key }) {
  const { t } = useLingui();
  const world = useFragment(
    graphql`
      fragment worldModes_world on World {
        id
      }
    `,
    worldRef,
  );

  return (
    <ContextBarNav label={t`World modes`}>
      <ContextBarNavItem asChild icon={<LayoutDashboard aria-hidden />}>
        <NavLink to={worldPath(world.id)} end>
          {t`Overview`}
        </NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<BookOpen aria-hidden />}>
        <NavLink to={worldWikiPath(world.id)}>{t`Wiki`}</NavLink>
      </ContextBarNavItem>
      <ContextBarNavItem asChild icon={<Users aria-hidden />}>
        <NavLink to={worldMembersPath(world.id)}>{t`Members`}</NavLink>
      </ContextBarNavItem>
    </ContextBarNav>
  );
}
