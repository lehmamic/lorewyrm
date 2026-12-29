import { useLingui } from '@lingui/react/macro';
import { FilePlus, Skull } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate } from 'react-router';

import { newEntryPath } from '../../new-entry/new-entry-url';
import { campaignStatblocksPath } from '../../routing/app-path';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { statblockCommandsQuery } from './__generated__/statblockCommandsQuery.graphql';

export function StatblockCommands({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { campaign } = useLazyLoadQuery<statblockCommandsQuery>(
    graphql`
      query statblockCommandsQuery($id: ID!) {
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
        id: 'campaign.statblocks',
        title: t`Go to stat blocks`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Skull aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: () => navigate(campaignStatblocksPath(campaignId)),
      },
      {
        id: 'statblock.create',
        title: t`New stat block`,
        section: AppCommandSection.Create,
        effect: AppCommandEffect.Show,
        icon: <FilePlus aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: () => navigate(newEntryPath(campaignStatblocksPath(campaignId))),
      },
    ],
    [campaignId, canEdit, navigate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
