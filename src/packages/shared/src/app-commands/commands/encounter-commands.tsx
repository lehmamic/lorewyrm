import { useLingui } from '@lingui/react/macro';
import { Plus, Swords } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate } from 'react-router';

import { newEntryPath } from '../../new-entry/new-entry-url';
import { campaignEncountersPath } from '../../routing/app-path';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { encounterCommandsQuery } from './__generated__/encounterCommandsQuery.graphql';

export function EncounterCommands({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { campaign } = useLazyLoadQuery<encounterCommandsQuery>(
    graphql`
      query encounterCommandsQuery($id: ID!) {
        campaign(id: $id) {
          viewerCanEdit
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );
  const canEdit = campaign?.viewerCanEdit ?? false;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'campaign.encounters',
        title: t`Go to encounters`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Swords aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: () => navigate(campaignEncountersPath(campaignId)),
      },
      {
        id: 'encounter.create',
        title: t`New encounter`,
        section: AppCommandSection.Create,
        effect: AppCommandEffect.Show,
        icon: <Plus aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: () => navigate(newEntryPath(campaignEncountersPath(campaignId))),
      },
    ],
    [campaignId, canEdit, navigate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
