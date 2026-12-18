import { useLingui } from '@lingui/react/macro';
import { BookMarked } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useRelayEnvironment } from 'react-relay';
import { useLocation } from 'react-router';

import { CompendiumEntryDialog } from '../../compendium/compendium-entry-dialog';
import { useLocale } from '../../i18n/locale-provider';
import { useActiveContext } from '../../routing/use-active-context';
import { type AppCommand, AppCommandGroup, AppCommandSearchKind, AppCommandSection } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import { findCompendiumEntries } from './find-compendium-entries';

type OpenEntry = { id: string; campaignId: string | null };

export function CompendiumCommands() {
  const { t } = useLingui();
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const { campaignId } = useActiveContext();
  const { key: locationKey } = useLocation();
  const [lastLocationKey, setLastLocationKey] = useState(locationKey);
  const [openEntry, setOpenEntry] = useState<OpenEntry | null>(null);

  if (locationKey !== lastLocationKey) {
    setLastLocationKey(locationKey);
    setOpenEntry(null);
  }

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'compendium.open',
        title: t`Open compendium entry`,
        section: AppCommandSection.GoTo,
        icon: <BookMarked aria-hidden />,
        parameters: {
          type: 'object',
          properties: { entryId: { type: 'string', title: t`Compendium entry`, minLength: 1 } },
          required: ['entryId'],
        },
        isAvailable: true,
        run: ({ entryId }) => setOpenEntry({ id: entryId, campaignId }),
        search: {
          kind: AppCommandSearchKind.Query,
          group: AppCommandGroup.Compendium,
          find: async (text) => {
            const entries = await findCompendiumEntries(environment, { text, locale, campaignId });

            return entries.map((entry) => ({
              key: entry.id,
              title: entry.name,
              description: [entry.type, entry.sources[0]?.source].filter(Boolean).join(' · '),
              icon: <BookMarked aria-hidden />,
              parameters: { entryId: entry.id },
            }));
          },
        },
      },
    ],
    [campaignId, environment, locale, t],
  );
  useRegisterAppCommands(commands);

  return (
    openEntry && (
      <CompendiumEntryDialog
        entryId={openEntry.id}
        campaignId={openEntry.campaignId}
        onClose={() => setOpenEntry(null)}
      />
    )
  );
}
