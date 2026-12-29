import { useLingui } from '@lingui/react/macro';
import { BookMarked } from 'lucide-react';
import { useMemo } from 'react';
import { useRelayEnvironment } from 'react-relay';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { useCompendiumPeek } from '../../compendium/compendium-peek-context';
import { EntryTypeIcon } from '../../compendium/entry-type-icon';
import { parseEntryTypeDefinition } from '../../compendium/parse-entry-type-definition';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import { useLocale } from '../../i18n/locale-provider';
import { useActiveContext } from '../../routing/use-active-context';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandGroup,
  AppCommandOrigin,
  AppCommandSearchKind,
  AppCommandSection,
} from '../app-command';
import { findCompendiumEntries } from './find-compendium-entries';

export function useCompendiumCommands(): AppCommand[] {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const { campaignId } = useActiveContext();
  const { typeLabel } = useEntryTypeLabels();
  const openPeek = useCompendiumPeek()?.open;

  return useMemo(
    () => [
      {
        id: 'compendium.open',
        title: t`Open compendium entry`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <BookMarked aria-hidden />,
        parameters: {
          type: 'object',
          properties: { entryId: { type: 'string', title: t`Compendium entry`, minLength: 1 } },
          required: ['entryId'],
        },
        isAvailable: openPeek !== undefined,
        run: ({ entryId }, origin) => openPeek?.(entryId, { keepsFocus: origin === AppCommandOrigin.Agent }),
        search: {
          kind: AppCommandSearchKind.Query,
          group: AppCommandGroup.Compendium,
          find: async (text) => {
            const { entries, total } = await findCompendiumEntries(environment, {
              text,
              locale,
              campaignId,
              isAdministrator,
            });
            const hits = entries.map((entry) => {
              const definition = parseEntryTypeDefinition(entry.typeDefinition);

              return {
                key: entry.id,
                title: entry.name,
                description: [typeLabel(entry.type, definition), entry.sources[0]?.source].filter(Boolean).join(' · '),
                icon: <EntryTypeIcon type={entry.type} definition={definition} />,
                parameters: { entryId: entry.id },
              };
            });

            return { hits, total };
          },
        },
      },
    ],
    [campaignId, environment, isAdministrator, locale, openPeek, t, typeLabel],
  );
}
