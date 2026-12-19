import { useLingui } from '@lingui/react/macro';
import { Plus, Swords } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { useCreateEncounterMutation } from '../../encounters/use-create-encounter-mutation';
import { useLocale } from '../../i18n/locale-provider';
import { campaignEncountersPath } from '../../routing/app-path';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { encounterCommandsQuery } from './__generated__/encounterCommandsQuery.graphql';
import { loadCommandContent } from './load-command-content';

export function EncounterCommands({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const { execute } = useCreateEncounterMutation();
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
        effect: AppCommandEffect.Change,
        icon: <Plus aria-hidden />,
        parameters: {
          type: 'object',
          properties: { title: { type: 'string', title: t`Title of the encounter`, minLength: 1 } },
          required: ['title'],
        },
        isAvailable: canEdit,
        run: async ({ title }) => {
          const response = await execute({ input: { campaignId, title, sceneId: null, sessionId: null }, locale });
          loadCommandContent(environment).catch(() => undefined);
          await navigate(campaignEncountersPath(campaignId, response.createEncounter.encounter!.id));
        },
      },
    ],
    [campaignId, canEdit, environment, execute, locale, navigate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
