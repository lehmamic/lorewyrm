import { useLingui } from '@lingui/react/macro';
import { BookOpen, LibraryBig } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import { Button, EmptyState } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { BookShelf } from '../../books/book-shelf';
import { useSelectedSystem } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { AppPath, campaignPath, compendiumPath } from '../../routing/app-path';
import { RuleSystemSelect } from '../../rule-systems/rule-system-select';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { booksPageFullQuery } from './__generated__/booksPageFullQuery.graphql';
import type { booksPageQuery } from './__generated__/booksPageQuery.graphql';
import type { booksPageSystemsQuery } from './__generated__/booksPageSystemsQuery.graphql';

function CompendiumLink({ to }: { to: string }) {
  const { t } = useLingui();

  return (
    <Button asChild iconStart={<LibraryBig aria-hidden />}>
      <Link to={to}>{t`Compendium`}</Link>
    </Button>
  );
}

function CampaignBooks({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<booksPageQuery>(
    graphql`
      query booksPageQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          name
        }
        readableBooks(campaignId: $id, locale: $locale) {
          ...bookShelf_books
        }
      }
    `,
    { id: campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  return (
    <Page
      title={t`Books`}
      description={<Link to={campaignPath(campaignId)}>{data.campaign.name}</Link>}
      actions={<CompendiumLink to={compendiumPath(campaignId)} />}
    >
      {data.readableBooks.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title={t`No books to read`}
          description={t`There are no free rules with text for this rule system. Other books appear here once a game master has unlocked them in the campaign settings.`}
        />
      ) : (
        <BookShelf books={data.readableBooks} campaignId={campaignId} systemId={null} />
      )}
    </Page>
  );
}

function SystemBooks({ systemId }: { systemId: string }) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const { locale } = useLocale();
  const { readableBooks } = useLazyLoadQuery<booksPageFullQuery>(
    graphql`
      query booksPageFullQuery($systemId: String!, $locale: String!) {
        readableBooks(systemId: $systemId, locale: $locale) {
          ...bookShelf_books
        }
      }
    `,
    { systemId, locale },
    { fetchPolicy: 'store-or-network' },
  );

  return readableBooks.length === 0 ? (
    <EmptyState
      icon={<BookOpen />}
      title={isAdministrator ? t`No book with text imported` : t`No books to read`}
      description={
        isAdministrator
          ? t`Books appear here once a content pack with their text is imported for this rule system.`
          : t`There are no free rules with text for this rule system. You find other books in the campaigns that unlock them.`
      }
    />
  ) : (
    <BookShelf books={readableBooks} campaignId={null} systemId={systemId} />
  );
}

function AllBooks() {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const { ruleSystems } = useLazyLoadQuery<booksPageSystemsQuery>(
    graphql`
      query booksPageSystemsQuery {
        ruleSystems {
          id
          name
          status
          officialSettings
        }
      }
    `,
    {},
    { fetchPolicy: 'store-or-network' },
  );
  const { systemId, selectSystem, linkSearch } = useSelectedSystem(ruleSystems);

  return (
    <Page
      title={t`Books`}
      description={
        isAdministrator
          ? t`Everything on the server. Players see only the free rules and what is unlocked in their campaign.`
          : t`The free rules of every rule system. You find other books in the campaigns that unlock them.`
      }
      actions={
        <>
          <RuleSystemSelect
            aria-label={t`Rule system`}
            systems={ruleSystems}
            value={systemId}
            onValueChange={selectSystem}
          />
          <CompendiumLink to={compendiumPath(null, linkSearch)} />
        </>
      }
    >
      <PageQueryBoundary key={systemId}>
        <SystemBooks systemId={systemId} />
      </PageQueryBoundary>
    </Page>
  );
}

export function BooksPage() {
  const { campaignId = null } = useParams();

  return (
    <PageQueryBoundary key={campaignId}>
      {campaignId ? <CampaignBooks campaignId={campaignId} /> : <AllBooks />}
    </PageQueryBoundary>
  );
}
