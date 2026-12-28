import { useLingui } from '@lingui/react/macro';
import { Archive, Layers, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { graphql, useFragment, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import {
  Button,
  ControlSize,
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowAction,
  Text,
  TextColor,
  TextElement,
  TextSize,
} from '@lorewyrm/design-system';

import {
  ReferencePlace,
  referencePlaces,
  useReferencePlaceLabels,
} from '../../compendium-cleanup/use-reference-labels';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { parseInstant } from '../../relay/scalars';
import { adminCleanupEntryPath, adminCleanupLayerPath, adminCleanupPackPath } from '../../routing/app-path';
import { shownParameter } from '../../routing/url-state/url-parameter';
import { UrlHistory, useUrlState } from '../../routing/url-state/use-url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminCleanupQuery } from './__generated__/adminCleanupQuery.graphql';
import type { adminCleanupRows$data, adminCleanupRows$key } from './__generated__/adminCleanupRows.graphql';

type RemovedRow = adminCleanupRows$data[number];

const rowsPerStep = 50;

const shownSchema = {
  packs: shownParameter('packs', rowsPerStep),
  layers: shownParameter('layers', rowsPerStep),
  entries: shownParameter('entries', rowsPerStep),
};

type ListName = keyof typeof shownSchema;

type RemovedListProps = {
  list: ListName;
  title: string;
  description: string;
  rows: adminCleanupRows$key;
  pathOf: (row: RemovedRow) => string;
  detailsOf: (row: RemovedRow, date: string) => string[];
  empty: { icon: ReactNode; title: string; description: string };
};

function RemovedList({ list, title, description, rows: rowsKey, pathOf, detailsOf, empty }: RemovedListProps) {
  const rows = useFragment(
    graphql`
      fragment adminCleanupRows on RemovedContent @relay(plural: true) {
        entryId
        packId
        packIds
        name
        removedAt
        references {
          characters
          statblocks
          loot
          encounters
          markdownLinks
        }
      }
    `,
    rowsKey,
  );
  const { t } = useLingui();
  const { locale } = useLocale();
  const { formatInstant } = useDateFormat();
  const placeLabels = useReferencePlaceLabels();
  const [shown, change] = useUrlState(shownSchema);
  const visible = rows.slice(0, shown[list]);
  const visibleCount = visible.length.toLocaleString(locale);
  const totalCount = rows.length.toLocaleString(locale);

  return (
    <SettingsSection title={title} description={description}>
      {rows.length === 0 ? (
        <SettingsSectionBody>
          <EmptyState {...empty} />
        </SettingsSectionBody>
      ) : (
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead>{t`Name`}</TableHead>
              {referencePlaces.map((place) => (
                <TableHead key={place} numeric>
                  {place === ReferencePlace.MarkdownLink ? t`Links` : placeLabels[place]}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row) => {
              const { characters, statblocks, loot, encounters, markdownLinks } = row.references;

              return (
                <TableRow key={`${row.entryId ?? ''}|${row.packId ?? ''}`} interactive>
                  <TableCell>
                    <TableRowAction asChild>
                      <Link to={pathOf(row)}>{row.name}</Link>
                    </TableRowAction>
                    <Text size={TextSize.Small} color={TextColor.Muted}>
                      {detailsOf(row, formatInstant(parseInstant(row.removedAt))).join(' · ')}
                    </Text>
                  </TableCell>
                  {[characters, statblocks, loot, encounters, markdownLinks].map((count, index) => (
                    <TableCell key={referencePlaces[index]} numeric>
                      <Text as={TextElement.Span} color={count === 0 ? TextColor.Muted : TextColor.Default}>
                        {count.toLocaleString(locale)}
                      </Text>
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {visible.length < rows.length && (
        <SettingsSectionFooter hint={t`${visibleCount} of ${totalCount} shown`}>
          <Button
            size={ControlSize.Small}
            onClick={() => change({ [list]: shown[list] + rowsPerStep }, { history: UrlHistory.Replace })}
          >
            {t`Show more`}
          </Button>
        </SettingsSectionFooter>
      )}
    </SettingsSection>
  );
}

function RemovedLists() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { removedCompendium } = useLazyLoadQuery<adminCleanupQuery>(
    graphql`
      query adminCleanupQuery($locale: String!) {
        removedCompendium(locale: $locale) {
          entries {
            ...adminCleanupRows
          }
          layers {
            ...adminCleanupRows
          }
          packs {
            ...adminCleanupRows
          }
        }
      }
    `,
    { locale },
    { fetchPolicy: 'store-and-network' },
  );

  return (
    <>
      <RemovedList
        list="packs"
        title={t`Retired packs`}
        description={t`Objects that use an entry of a retired pack.`}
        rows={removedCompendium.packs}
        pathOf={(row) => adminCleanupPackPath(row.packId!)}
        detailsOf={(row, date) => [...row.packIds, t`Retired ${date}`]}
        empty={{
          icon: <Archive />,
          title: t`No retired pack`,
          description: t`A pack appears here when you retire it under Content packs.`,
        }}
      />
      <RemovedList
        list="layers"
        title={t`Removed layers`}
        description={t`Entries that one pack no longer brings while another still does. Their references are those of the entry.`}
        rows={removedCompendium.layers}
        pathOf={(row) => adminCleanupLayerPath(row.entryId!, row.packId!)}
        detailsOf={(row, date) => [row.entryId!, ...row.packIds, t`Removed ${date}`]}
        empty={{
          icon: <Layers />,
          title: t`No removed layer`,
          description: t`An entry appears here when one of its packs drops it and another keeps it.`,
        }}
      />
      <RemovedList
        list="entries"
        title={t`Removed entries`}
        description={t`Entries that no pack brings anymore.`}
        rows={removedCompendium.entries}
        pathOf={(row) => adminCleanupEntryPath(row.entryId!)}
        detailsOf={(row, date) => [row.entryId!, ...row.packIds, t`Removed ${date}`]}
        empty={{
          icon: <Trash2 />,
          title: t`No removed entry`,
          description: t`An entry appears here when a new version of a pack or its retirement removes it everywhere.`,
        }}
      />
    </>
  );
}

export function AdminCleanup() {
  const { t } = useLingui();

  return (
    <>
      <Text color={TextColor.Muted}>
        {t`Removed content that characters, NPC stat blocks, loot, encounters and texts may still use. Each number counts objects: an object counts once per place, however often it names an entry. Nothing is changed or deleted here.`}
      </Text>
      <PageQueryBoundary>
        <RemovedLists />
      </PageQueryBoundary>
    </>
  );
}
