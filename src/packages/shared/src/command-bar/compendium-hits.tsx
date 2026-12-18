import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { CommandGroup, CommandItem } from '@dm-tool/design-system';

import { EntryTypeIcon } from '../compendium/entry-type-icon';
import { useEntryTypeLabels } from '../compendium/use-entry-type-labels';
import { useLocale } from '../i18n/locale-provider';
import { compendiumEntryPath } from '../routing/app-path';
import type { compendiumHitsQuery } from './__generated__/compendiumHitsQuery.graphql';

export type CompendiumHitsProps = {
  campaignId: string;
  systemId: string;
  search: string;
  limit: number;
  onSelect: (path: string) => void;
};

export function CompendiumHits({ campaignId, systemId, search, limit, onSelect }: CompendiumHitsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { typeLabel } = useEntryTypeLabels();
  const data = useLazyLoadQuery<compendiumHitsQuery>(
    graphql`
      query compendiumHitsQuery($systemId: String!, $campaignId: ID!, $search: String, $count: Int!, $locale: String!) {
        compendiumEntries(
          systemId: $systemId
          campaignId: $campaignId
          search: $search
          first: $count
          locale: $locale
        ) {
          edges {
            node {
              id
              type
              name
            }
          }
        }
      }
    `,
    { systemId, campaignId, search: search || null, count: limit, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entries = data.compendiumEntries?.edges?.map((edge) => edge.node) ?? [];

  if (entries.length === 0) {
    return null;
  }

  return (
    <CommandGroup heading={t`Compendium`}>
      {entries.map((entry) => (
        <CommandItem
          key={entry.id}
          value={entry.id}
          icon={<EntryTypeIcon type={entry.type} />}
          shortcut={typeLabel(entry.type)}
          onSelect={() => onSelect(compendiumEntryPath(campaignId, entry.id))}
        >
          {entry.name}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
