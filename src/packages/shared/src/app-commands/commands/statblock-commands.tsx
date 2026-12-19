import { useLingui } from '@lingui/react/macro';
import { FilePlus, Skull } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { campaignStatblocksPath } from '../../routing/app-path';
import { useCreateStatblockMutation } from '../../statblocks/use-create-statblock-mutation';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { statblockCommandsQuery } from './__generated__/statblockCommandsQuery.graphql';
import { loadCommandContent } from './load-command-content';

export function StatblockCommands({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const { execute } = useCreateStatblockMutation();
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
        effect: AppCommandEffect.Change,
        icon: <FilePlus aria-hidden />,
        parameters: {
          type: 'object',
          properties: { name: { type: 'string', title: t`Name of the stat block`, minLength: 1 } },
          required: ['name'],
        },
        isAvailable: canEdit,
        run: async ({ name }) => {
          const response = await execute({ campaignId, name, baseEntryId: null, baseStatblockId: null });
          loadCommandContent(environment).catch(() => undefined);
          await navigate(campaignStatblocksPath(campaignId, response.createStatblock.statblock!.id));
        },
      },
    ],
    [campaignId, canEdit, environment, execute, navigate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
