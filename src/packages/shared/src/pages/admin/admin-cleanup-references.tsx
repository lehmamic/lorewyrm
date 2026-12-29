import { useLingui } from '@lingui/react/macro';
import { CircleCheck, FileQuestion } from 'lucide-react';
import { Fragment } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useNavigate, useParams } from 'react-router';

import {
  Badge,
  Button,
  ButtonVariant,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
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
} from '@lorewyrm/design-system';

import { ArticleCategory } from '../../articles/article-category';
import { useArticleLabels } from '../../articles/use-article-labels';
import { DeleteButton } from '../../compendium-cleanup/delete-unused';
import { referencePath } from '../../compendium-cleanup/reference-path';
import { ReplaceEntryDialog } from '../../compendium-cleanup/replace-entry-dialog';
import { rowsPerStep, ShowMoreFooter } from '../../compendium-cleanup/show-more-footer';
import { useDeleteRemovedContentMutation } from '../../compendium-cleanup/use-delete-removed-content-mutation';
import {
  ReferencePlace,
  referencePlaces,
  useReferencePlaceLabels,
} from '../../compendium-cleanup/use-reference-labels';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { useMigrationLabels } from '../../migrations/use-migration-labels';
import { parseInstant } from '../../relay/scalars';
import { adminCleanupLayerPath, adminCleanupPath, adminMigrationPath } from '../../routing/app-path';
import { shownParameter } from '../../routing/url-state/url-parameter';
import { UrlHistory, useUrlState } from '../../routing/url-state/use-url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type {
  adminCleanupReferencesQuery,
  adminCleanupReferencesQuery$data,
} from './__generated__/adminCleanupReferencesQuery.graphql';
import { CleanupLink } from './admin-cleanup-references.styled';
import { useCleanup } from './use-cleanup';

type Removed = NonNullable<adminCleanupReferencesQuery$data['compendiumReferences']>;
type Reference = Removed['references'][number];

const namesPerRow = 5;

const shownSchema = {
  [ReferencePlace.Character]: shownParameter('characters', rowsPerStep),
  [ReferencePlace.Statblock]: shownParameter('statblocks', rowsPerStep),
  [ReferencePlace.Loot]: shownParameter('loot', rowsPerStep),
  [ReferencePlace.Encounter]: shownParameter('encounters', rowsPerStep),
  [ReferencePlace.MarkdownLink]: shownParameter('links', rowsPerStep),
  compendium: shownParameter('compendium', rowsPerStep),
};

function RemovedActions({ removed }: { removed: Removed }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const deletion = useDeleteRemovedContentMutation();
  const cleanUp = useCleanup();
  const { entryId = null, packId = null, name, isUsed } = removed;

  if (isUsed) {
    return entryId === null ? null : (
      <SettingsSectionFooter
        hint={
          packId === null
            ? t`Choose an entry that takes its place, or keep it as it is.`
            : t`Another pack still brings this entry. Choose one that takes its place, or keep it as it is.`
        }
      >
        <ReplaceEntryDialog
          entryId={entryId}
          name={name}
          hasReplacement={removed.replacement != null}
          onReplaced={(runId) => void navigate(adminMigrationPath(runId))}
        />
      </SettingsSectionFooter>
    );
  }

  const deleteIt = async () => {
    const isDeleted = await cleanUp(
      async () => (await deletion.execute({ items: [{ entryId, packId }] })).deleteRemovedContent.cleanupResult,
      () => t`Deleted ${name}`,
    );
    if (isDeleted) {
      void navigate(adminCleanupPath);
    }
  };

  return (
    <SettingsSectionFooter hint={t`You can undo it right afterwards.`}>
      <DeleteButton variant={ButtonVariant.Destructive} onDelete={deleteIt}>
        {t`Delete`}
      </DeleteButton>
    </SettingsSectionFooter>
  );
}

function RemovedFacts({ removed }: { removed: Removed }) {
  const { t } = useLingui();
  const { formatInstant } = useDateFormat();
  const { entryId, packId, replacement } = removed;
  const date = formatInstant(parseInstant(removed.removedAt));
  const kind = !entryId ? t`Retired pack` : packId ? t`Removed layer` : t`Removed entry`;
  const facts = [
    { term: t`Type`, details: kind },
    ...(entryId ? [{ term: t`Entry id`, details: entryId }] : []),
    ...(packId ? [{ term: t`Content pack`, details: packId }] : []),
    { term: entryId ? t`Removed on` : t`Retired on`, details: date },
    ...(replacement ? [{ term: t`Replaced by`, details: `${replacement.name} (${replacement.entryId})` }] : []),
  ];

  return (
    <SettingsSection
      title={removed.name}
      description={<CleanupLink to={adminCleanupPath}>{t`All removed content`}</CleanupLink>}
    >
      <SettingsSectionBody>
        <DescriptionList>
          {facts.map(({ term, details }) => (
            <DescriptionItem key={term}>
              <DescriptionTerm>{term}</DescriptionTerm>
              <DescriptionDetails>{details}</DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
        {!entryId &&
          removed.isUsed &&
          t`Its entries are still used. Choose a replacement for each of them, or keep the pack.`}
      </SettingsSectionBody>
      <RemovedActions removed={removed} />
    </SettingsSection>
  );
}

function ReferenceTable({
  title,
  references,
  packId,
}: {
  title: string;
  references: readonly Reference[];
  packId: string | null;
}) {
  const { t } = useLingui();
  const { kindLabel } = useMigrationLabels();
  const { categoryLabel } = useArticleLabels();

  const entryLinks = ({ entries }: Reference, ofPack: string) => {
    const rest = entries.length - namesPerRow;
    return (
      <>
        {entries.slice(0, namesPerRow).map(({ entryId, name }, index) => (
          <Fragment key={entryId}>
            {index > 0 && ', '}
            <CleanupLink to={adminCleanupLayerPath(entryId, ofPack)}>{name}</CleanupLink>
          </Fragment>
        ))}
        {rest > 0 && ` ${t`and ${rest} more`}`}
      </>
    );
  };
  const nameOf = ({ name, kind }: Reference) => name ?? (kind === 'CHARACTER' ? t`Unnamed character` : kindLabel(kind));

  return (
    <Table aria-label={title}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
          <TableHead>{t`Type`}</TableHead>
          <TableHead>{t`Campaign or world`}</TableHead>
          {packId && <TableHead>{t`Entries used`}</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {references.map((reference) => {
          const path = reference.canOpen ? referencePath(reference) : null;

          return (
            <TableRow key={`${reference.kind}:${reference.targetId}`}>
              <TableCell>
                {path ? <CleanupLink to={path}>{nameOf(reference)}</CleanupLink> : nameOf(reference)}{' '}
                {reference.isDeleted && <Badge>{t`Deleted`}</Badge>}
              </TableCell>
              <TableCell>
                {reference.category ? categoryLabel(reference.category as ArticleCategory) : kindLabel(reference.kind)}
              </TableCell>
              <TableCell>{reference.campaignName ?? reference.worldName ?? '–'}</TableCell>
              {packId && <TableCell>{entryLinks(reference, packId)}</TableCell>}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function ContentTable({ title, content }: { title: string; content: Removed['content'] }) {
  const { t } = useLingui();
  const kinds: Record<string, string> = {
    ENTRY: t`Entry`,
    BOOK_SECTION: t`Book section`,
    RULE_PLUGIN: t`Rule plugin`,
  };

  return (
    <Table aria-label={title}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
          <TableHead>{t`Type`}</TableHead>
          <TableHead>{t`Id`}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {content.map(({ kind, targetId, name }) => (
          <TableRow key={`${kind}:${targetId}`}>
            <TableCell>{name}</TableCell>
            <TableCell>{kinds[kind] ?? kind}</TableCell>
            <TableCell>{targetId}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function References({ entryId, packId }: { entryId: string | null; packId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const placeLabels = useReferencePlaceLabels();
  const [shown, change] = useUrlState(shownSchema);
  const { compendiumReferences: removed } = useLazyLoadQuery<adminCleanupReferencesQuery>(
    graphql`
      query adminCleanupReferencesQuery($entryId: String, $packId: String, $locale: String!) {
        compendiumReferences(entryId: $entryId, packId: $packId, locale: $locale) {
          name
          entryId
          packId
          removedAt
          isUsed
          replacement {
            entryId
            name
          }
          content {
            kind
            targetId
            name
          }
          references {
            place
            kind
            targetId
            name
            campaignId
            campaignName
            worldId
            worldName
            category
            sessionId
            isDeleted
            canOpen
            entries {
              entryId
              name
            }
          }
        }
      }
    `,
    { entryId, packId, locale },
    { fetchPolicy: 'store-and-network' },
  );

  if (!removed) {
    return (
      <EmptyState
        icon={<FileQuestion />}
        title={t`This is not removed`}
        description={t`It was never removed, or it is back since.`}
        action={
          <Button asChild>
            <Link to={adminCleanupPath}>{t`Back to the clean up`}</Link>
          </Button>
        }
      />
    );
  }

  const contentCount = removed.content.length.toLocaleString(locale);
  const contentTitle = t`Compendium (${contentCount})`;
  const visibleContent = removed.content.slice(0, shown.compendium);

  return (
    <>
      <RemovedFacts removed={removed} />
      {!removed.isUsed && (
        <EmptyState
          icon={<CircleCheck />}
          title={t`Nothing uses it any more`}
          description={t`No character, NPC stat block, loot, encounter, text or other content of the compendium refers to it.`}
        />
      )}
      {referencePlaces.map((place) => {
        const references = removed.references.filter((reference) => reference.place === place);
        const label = placeLabels[place];
        const count = references.length.toLocaleString(locale);
        const title = t`${label} (${count})`;
        const visible = references.slice(0, shown[place]);

        return (
          references.length > 0 && (
            <SettingsSection key={place} title={title}>
              <ReferenceTable
                title={title}
                references={visible}
                packId={removed.entryId ? null : (removed.packId ?? null)}
              />
              <ShowMoreFooter
                visible={visible.length}
                total={references.length}
                onShow={(shownCount) => change({ [place]: shownCount }, { history: UrlHistory.Replace })}
              />
            </SettingsSection>
          )
        );
      })}
      {removed.content.length > 0 && (
        <SettingsSection
          title={contentTitle}
          description={t`Entries, books and rule systems that link to it. The links lead to the replacement once you choose one.`}
        >
          <ContentTable title={contentTitle} content={visibleContent} />
          <ShowMoreFooter
            visible={visibleContent.length}
            total={removed.content.length}
            onShow={(shownCount) => change({ compendium: shownCount }, { history: UrlHistory.Replace })}
          />
        </SettingsSection>
      )}
    </>
  );
}

export function AdminCleanupReferences() {
  const { entryId = null, packId = null } = useParams();

  return (
    <PageQueryBoundary key={`${entryId ?? ''}|${packId ?? ''}`}>
      <References entryId={entryId} packId={packId} />
    </PageQueryBoundary>
  );
}
