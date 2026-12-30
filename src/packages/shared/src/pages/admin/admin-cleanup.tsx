import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Archive, Layers, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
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
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { DeleteAllUnusedFooter, DeleteUnusedCell } from '../../compendium-cleanup/delete-unused';
import { rowsPerStep, ShowMoreFooter } from '../../compendium-cleanup/show-more-footer';
import { useDeleteRemovedContentMutation } from '../../compendium-cleanup/use-delete-removed-content-mutation';
import {
  ReferencePlace,
  referencePlaces,
  useReferencePlaceLabels,
} from '../../compendium-cleanup/use-reference-labels';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { parseInstant } from '../../relay/scalars';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { adminCleanupEntryPath, adminCleanupLayerPath, adminCleanupPackPath } from '../../routing/app-path';
import { shownParameter } from '../../routing/url-state/url-parameter';
import { UrlHistory, useUrlState } from '../../routing/url-state/use-url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminCleanupImagesQuery } from './__generated__/adminCleanupImagesQuery.graphql';
import type { adminCleanupPluginsQuery } from './__generated__/adminCleanupPluginsQuery.graphql';
import type { adminCleanupQuery } from './__generated__/adminCleanupQuery.graphql';
import type { adminCleanupRows$data, adminCleanupRows$key } from './__generated__/adminCleanupRows.graphql';
import { AdminCleanupImages } from './admin-cleanup-images';
import { AdminCleanupPlugins } from './admin-cleanup-plugins';
import { useCleanup } from './use-cleanup';

type RemovedRow = adminCleanupRows$data[number];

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
  deleteAllLabel: string;
  rows: adminCleanupRows$key;
  pathOf: (row: RemovedRow) => string;
  detailsOf: (row: RemovedRow, date: string) => string[];
  empty: { icon: ReactNode; title: string; description: string };
};

function RemovedList({
  list,
  title,
  description,
  deleteAllLabel,
  rows: rowsKey,
  pathOf,
  detailsOf,
  empty,
}: RemovedListProps) {
  const rows = useFragment(
    graphql`
      fragment adminCleanupRows on RemovedContent @relay(plural: true) {
        entryId
        packId
        packIds
        name
        removedAt
        isUsed
        replacement {
          name
        }
        references {
          characters
          statblocks
          loot
          encounters
          markdownLinks
          compendium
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
  const unused = rows.filter((row) => !row.isUsed);
  const deletion = useDeleteRemovedContentMutation();
  const cleanUp = useCleanup();

  const deleteRows = (deleted: readonly RemovedRow[]) => {
    const items = deleted.map(({ entryId, packId }) => ({ entryId, packId }));
    const [first] = deleted;
    const name = first?.name;
    return cleanUp(
      async () => (await deletion.execute({ items })).deleteRemovedContent.cleanupResult,
      (count) =>
        items.length === 1 ? t`Deleted ${name}` : plural(count, { one: 'Deleted # item', other: 'Deleted # items' }),
    );
  };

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
              <TableHead numeric>{t`Compendium`}</TableHead>
              <TableHead>
                <VisuallyHidden>{t`Actions`}</VisuallyHidden>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row) => {
              const { characters, statblocks, loot, encounters, markdownLinks, compendium } = row.references;
              const replacementName = row.replacement?.name;

              return (
                <TableRow key={`${row.entryId ?? ''}|${row.packId ?? ''}`} interactive>
                  <TableCell>
                    <TableRowAction asChild>
                      <Link to={pathOf(row)}>{row.name}</Link>
                    </TableRowAction>
                    <Text size={TextSize.Small} color={TextColor.Muted}>
                      {detailsOf(row, formatInstant(parseInstant(row.removedAt))).join(' · ')}
                    </Text>
                    {replacementName && (
                      <Text size={TextSize.Small} color={TextColor.Muted}>
                        {t`Replaced by ${replacementName}`}
                      </Text>
                    )}
                  </TableCell>
                  {[characters, statblocks, loot, encounters, markdownLinks, compendium].map((count, index) => (
                    <TableCell key={referencePlaces[index] ?? 'compendium'} numeric>
                      <Text as={TextElement.Span} color={count === 0 ? TextColor.Muted : TextColor.Default}>
                        {count.toLocaleString(locale)}
                      </Text>
                    </TableCell>
                  ))}
                  <TableCell>
                    <DeleteUnusedCell name={row.name} isUsed={row.isUsed} onDelete={() => deleteRows([row])} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <ShowMoreFooter
        visible={visible.length}
        total={rows.length}
        onShow={(count) => change({ [list]: count }, { history: UrlHistory.Replace })}
      />
      <DeleteAllUnusedFooter count={unused.length} label={deleteAllLabel} onDelete={() => deleteRows(unused)} />
    </SettingsSection>
  );
}

function PluginVersions() {
  const { locale } = useLocale();
  const { rulePluginVersions } = useRevisitedQuery<adminCleanupPluginsQuery>(
    graphql`
      query adminCleanupPluginsQuery($locale: String!) {
        rulePluginVersions(locale: $locale) {
          ...adminCleanupPlugins
        }
      }
    `,
    { locale },
  );

  return <AdminCleanupPlugins versions={rulePluginVersions} />;
}

function UnusedImages() {
  const { orphanedImages } = useRevisitedQuery<adminCleanupImagesQuery>(
    graphql`
      query adminCleanupImagesQuery {
        orphanedImages {
          ...adminCleanupImages
        }
      }
    `,
    {},
  );

  return <AdminCleanupImages images={orphanedImages} />;
}

function RemovedLists() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { removedCompendium } = useRevisitedQuery<adminCleanupQuery>(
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
  );

  return (
    <>
      <RemovedList
        list="packs"
        title={t`Retired packs`}
        description={t`Objects that use an entry of a retired pack, also where another pack still brings that entry.`}
        deleteAllLabel={t`Delete all unused packs`}
        rows={removedCompendium.packs}
        pathOf={(row) => adminCleanupPackPath(row.packId!)}
        detailsOf={(row, date) => [...row.packIds, t`Retired ${date}`]}
        empty={{
          icon: <Archive />,
          title: t`No retired pack`,
          description: t`A pack appears here when you retire it under Extensions.`,
        }}
      />
      <RemovedList
        list="layers"
        title={t`Removed layers`}
        description={t`Entries that one pack no longer brings while another still does. Their references are those of the entry.`}
        deleteAllLabel={t`Delete all unused layers`}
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
        description={t`Entries that no pack brings any more.`}
        deleteAllLabel={t`Delete all unused entries`}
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
        {t`Delete what nothing uses any more. Only replaced versions of rule systems are deleted by themselves, and every deletion is logged. What is still used stays until you choose a replacement for it: open it to see where. Each number counts objects: an object counts once per place, however often it names an entry, also in the state that taking back a migration would restore.`}
      </Text>
      <PageQueryBoundary>
        <PluginVersions />
      </PageQueryBoundary>
      <PageQueryBoundary>
        <UnusedImages />
      </PageQueryBoundary>
      {/* Last, because it reads the whole compendium and would move the lists below it when it arrives */}
      <PageQueryBoundary>
        <RemovedLists />
      </PageQueryBoundary>
    </>
  );
}
