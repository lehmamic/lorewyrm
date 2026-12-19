import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import { AppPath, newCampaignPath, newCharacterPath } from '../../routing/app-path';
import { useActiveContext } from '../../routing/use-active-context';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';

export function useCreateCommands(): AppCommand[] {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { worldId } = useActiveContext();

  return useMemo(() => {
    const create = (id: string, title: string, path: string): AppCommand => ({
      id,
      title,
      section: AppCommandSection.Create,
      effect: AppCommandEffect.Show,
      icon: <Plus aria-hidden />,
      parameters: noParameters,
      isAvailable: true,
      run: () => navigate(path),
    });

    return [
      create('campaign.create', t`New campaign`, newCampaignPath(worldId ?? undefined)),
      create('character.create', t`New character`, newCharacterPath),
      create('world.create', t`New world`, AppPath.NewWorld),
    ];
  }, [navigate, t, worldId]);
}
