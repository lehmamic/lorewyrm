import { useLingui } from '@lingui/react/macro';
import { CircleCheck, FileQuestion } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Badge,
  Button,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@lorewyrm/design-system';

import { ArticleCategory } from '../../articles/article-category';
import { useArticleLabels } from '../../articles/use-article-labels';
import { referencePath } from '../../compendium-cleanup/reference-path';
import { rowsPerStep, ShowMoreFooter } from '../../compendium-cleanup/show-more-footer';
import {
  ReferencePlace,
  referencePlaces,
  useReferencePlaceLabels,
} from '../../compendium-cleanup/use-reference-labels';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { useMigrationLabels } from '../../migrations/use-migration-labels';
import { parseInstant } from '../../relay/scalars';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { adminCleanupPath } from '../../routing/app-path';
import { shownParameter } from '../../routing/url-state/url-parameter';
import { UrlHistory, useUrlState } from '../../routing/url-state/use-url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type {
  adminCleanupReferencesQuery,
  adminCleanupReferencesQuery$data,
} from './__generated__/adminCleanupReferencesQuery.graphql';
import { CleanupLink } from './admin-cleanup-references.styled';

type Removed = NonNullable<adminCleanupReferencesQuery$data['compendiumReferences']>;
type Reference = Removed['references'][number];

const namesPerRow = 5;

const shownSchema = {
  [ReferencePlace.Character]: shownParameter('characters', rowsPerStep),
  [ReferencePlace.Statblock]: shownParameter('statblocks', rowsPerStep),
  [ReferencePlace.Loot]: shownParameter('loot', rowsPerStep),
  [ReferencePlace.Encounter]: shownParameter('encounters', rowsPerStep),
  [ReferencePlace.MarkdownLink]: shownParameter('links', rowsPerStep),
};

function RemovedFacts({ removed }: { removed: Removed }) {
  const { t } = useLingui();
  const { formatInstant } = useDateFormat();
  const { entryId, packId } = removed;
  const date = formatInstant(parseInstant(removed.removedAt));
  const kind = !entryId ? t`Retired pack` : packId ? t`Removed layer` : t`Removed entry`;
  const facts = [
    { term: t`Type`, details: kind },
    ...(entryId ? [{ term: t`Entry id`, details: entryId }] : []),
    ...(packId ? [{ term: t`Content pack`, details: packId }] : []),
    { term: entryId ? t`Removed on` : t`Retired on`, details: date },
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
      </SettingsSectionBody>
    </SettingsSection>
  );
}

function ReferenceTable({
  title,
  references,
  showsEntries,
}: {
  title: string;
  references: readonly Reference[];
  showsEntries: boolean;
}) {
  const { t } = useLingui();
  const { kindLabel } = useMigrationLabels();
  const { categoryLabel } = useArticleLabels();

  const entryNames = ({ entries }: Reference) => {
    const names = entries
      .slice(0, namesPerRow)
      .map(({ name }) => name)
      .join(', ');
    const rest = entries.length - namesPerRow;
    return rest > 0 ? t`${names} and ${rest} more` : names;
  };
  const nameOf = ({ name, kind }: Reference) => name ?? (kind === 'CHARACTER' ? t`Unnamed character` : kindLabel(kind));

  return (
    <Table aria-label={title}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
          <TableHead>{t`Type`}</TableHead>
          <TableHead>{t`Campaign or world`}</TableHead>
          {showsEntries && <TableHead>{t`Entries used`}</TableHead>}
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
              {showsEntries && <TableCell>{entryNames(reference)}</TableCell>}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function References({ entryId, packId }: { entryId: string | null; packId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const placeLabels = useReferencePlaceLabels();
  const [shown, change] = useUrlState(shownSchema);
  const { compendiumReferences: removed } = useRevisitedQuery<adminCleanupReferencesQuery>(
    graphql`
      query adminCleanupReferencesQuery($entryId: String, $packId: String, $locale: String!) {
        compendiumReferences(entryId: $entryId, packId: $packId, locale: $locale) {
          name
          entryId
          packId
          removedAt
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

  return (
    <>
      <RemovedFacts removed={removed} />
      {removed.references.length === 0 && (
        <EmptyState
          icon={<CircleCheck />}
          title={t`Nothing uses it any more`}
          description={t`No character, NPC stat block, loot, encounter or text refers to it. Other entries and books of the compendium are not checked.`}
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
              <ReferenceTable title={title} references={visible} showsEntries={!removed.entryId} />
              <ShowMoreFooter
                visible={visible.length}
                total={references.length}
                onShow={(shownCount) => change({ [place]: shownCount }, { history: UrlHistory.Replace })}
              />
            </SettingsSection>
          )
        );
      })}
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
