import { useLingui } from '@lingui/react/macro';
import { BookLock } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { EmptyState, SettingsSection, SettingsSectionBody, Skeleton } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { QueryBoundary } from '../relay/query-boundary';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { campaignBooksSectionQuery } from './__generated__/campaignBooksSectionQuery.graphql';
import { CampaignBookRow } from './campaign-book-row';
import { useLockCampaignBookMutation } from './use-lock-campaign-book-mutation';
import { useUnlockCampaignBookMutation } from './use-unlock-campaign-book-mutation';

function CampaignBooks({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const unlock = useUnlockCampaignBookMutation();
  const lock = useLockCampaignBookMutation();
  const { runWhenIdle, isProcessing } = useMutationQueue();
  const data = useLazyLoadQuery<campaignBooksSectionQuery>(
    graphql`
      query campaignBooksSectionQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          hasImportedBooks
          books(locale: $locale) {
            id
            ...campaignBookRow_book
          }
        }
      }
    `,
    { id: campaignId, locale },
    { fetchPolicy: 'store-and-network' },
  );
  const books = data.campaign?.books ?? [];

  const change = (bookId: string, checked: boolean) => {
    const { execute } = checked ? unlock : lock;

    void runWhenIdle(() => execute({ campaignId, bookId, locale })).catch(showError);
  };

  if (books.length === 0) {
    return (
      <SettingsSectionBody>
        <EmptyState
          icon={<BookLock />}
          title={data.campaign?.hasImportedBooks ? t`No books assigned to you` : t`No book for this rule system`}
          description={
            data.campaign?.hasImportedBooks
              ? t`Only administrators assign books. Ask one to assign a book to you, then unlock it here. Until then everyone in the campaign sees the open rules (SRD).`
              : t`The server has no book for the rule system of this campaign. An administrator has to import one first. Until then everyone sees the open rules (SRD).`
          }
        />
      </SettingsSectionBody>
    );
  }

  return books.map((book) => (
    <CampaignBookRow key={book.id} book={book} isProcessing={isProcessing} onChange={change} />
  ));
}

export function CampaignBooksSection({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();

  return (
    <SettingsSection
      title={t`Books`}
      description={
        isAdministrator
          ? t`Everyone in this campaign sees the content of the books you unlock here. As an administrator you can unlock every book; it is then assigned to you as well.`
          : t`Everyone in this campaign sees the content of the books you unlock here. Only administrators assign books to people.`
      }
    >
      <QueryBoundary
        fallback={
          <SettingsSectionBody>
            <Skeleton height="var(--space-6)" />
          </SettingsSectionBody>
        }
        errorFallback={
          <SettingsSectionBody>{t`The books could not be loaded. Reload the page to try again.`}</SettingsSectionBody>
        }
      >
        <CampaignBooks campaignId={campaignId} />
      </QueryBoundary>
    </SettingsSection>
  );
}
