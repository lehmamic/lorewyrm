import { useLingui } from '@lingui/react/macro';
import { Package } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Button,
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
  TextSize,
} from '@lorewyrm/design-system';

import { ContentPackTypeCounts } from '../../content-packs/content-pack-type-counts';
import { ContentPackRetirement, hasRetirementAction } from '../../extensions/content-pack-retirement';
import { ContentPackStatus } from '../../extensions/content-pack-status';
import { Facts } from '../../extensions/facts';
import { RequiredPlugin } from '../../extensions/required-plugin';
import { type ContentPack, useExtensions } from '../../extensions/use-extensions';
import { useLanguageNames } from '../../extensions/use-language-names';
import { useDateFormat } from '../../i18n/format-date';
import { useLocale } from '../../i18n/locale-provider';
import { parseInstant } from '../../relay/scalars';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { adminBookPath, adminExtensionsPath } from '../../routing/app-path';
import { TextLink } from '../../routing/text-link.styled';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminContentPackBooksQuery } from './__generated__/adminContentPackBooksQuery.graphql';

function PackBooks({ pack }: { pack: ContentPack }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  // Why: retiring and restoring change which books there are.
  const { books } = useFreshQuery<adminContentPackBooksQuery>(
    graphql`
      query adminContentPackBooksQuery($locale: String!) {
        books(locale: $locale, includeOpen: true) {
          id
        }
      }
    `,
    { locale },
    { fetchKey: pack.retiredAt ?? '' },
  );
  const active = new Set(books.map(({ id }) => id));

  return (
    <Table aria-label={t`Books`}>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pack.sources.map(({ bookId, name }) =>
          active.has(bookId) ? (
            <TableRow key={bookId} interactive>
              <TableCell>
                <TableRowAction asChild>
                  <Link to={adminBookPath(bookId)}>{name}</Link>
                </TableRowAction>
              </TableCell>
            </TableRow>
          ) : (
            <TableRow key={bookId}>
              <TableCell>
                {name}
                <Text size={TextSize.Small} color={TextColor.Muted}>
                  {t`In no active content pack`}
                </Text>
              </TableCell>
            </TableRow>
          ),
        )}
      </TableBody>
    </Table>
  );
}

function ContentPackDetail({ packId }: { packId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const languageNames = useLanguageNames();
  const { formatInstant } = useDateFormat();
  const { plugins, packs } = useExtensions();
  const pack = packs.find((candidate) => candidate.packId === packId);

  if (!pack) {
    return (
      <EmptyState
        icon={<Package />}
        title={t`This content pack is not installed`}
        action={
          <Button asChild>
            <Link to={adminExtensionsPath}>{t`Back to the extensions`}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <SettingsSection
        title={pack.packId}
        description={<TextLink to={adminExtensionsPath}>{t`All extensions`}</TextLink>}
      >
        <SettingsSectionBody>
          <Facts
            facts={[
              { term: t`Version`, details: pack.version },
              { term: t`Rule system`, details: pack.ruleSystemName },
              { term: t`Requires`, details: <RequiredPlugin pack={pack} plugins={plugins} /> },
              { term: t`Languages`, details: languageNames(pack.languages) },
              {
                term: t`Entries`,
                details: (
                  <>
                    {pack.entryCount.toLocaleString(locale)}
                    <ContentPackTypeCounts types={pack.types} />
                  </>
                ),
              },
              { term: t`Imported`, details: formatInstant(parseInstant(pack.importedAt)) },
              { term: t`Status`, details: <ContentPackStatus pack={pack} /> },
            ]}
          />
        </SettingsSectionBody>
        {hasRetirementAction(pack) && (
          <SettingsSectionFooter>
            <ContentPackRetirement pack={pack} />
          </SettingsSectionFooter>
        )}
      </SettingsSection>
      <SettingsSection title={t`Books`}>
        <PageQueryBoundary>
          <PackBooks pack={pack} />
        </PageQueryBoundary>
      </SettingsSection>
    </>
  );
}

export function AdminContentPack() {
  const { packId = '' } = useParams();

  return (
    <PageQueryBoundary key={packId}>
      <ContentPackDetail packId={packId} />
    </PageQueryBoundary>
  );
}
