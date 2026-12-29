import { useLingui } from '@lingui/react/macro';
import { BookLock } from 'lucide-react';
import { useRef, useState } from 'react';
import { graphql, useFragment, useRelayEnvironment } from 'react-relay';

import {
  Button,
  ControlSize,
  EmptyState,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  Skeleton,
  SortableList,
} from '@lorewyrm/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { QueryBoundary } from '../relay/query-boundary';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { campaignBooksSection_campaign$key } from './__generated__/campaignBooksSection_campaign.graphql';
import type { campaignBooksSectionQuery } from './__generated__/campaignBooksSectionQuery.graphql';
import { CampaignBookConflicts } from './campaign-book-conflicts';
import { CampaignBookRow } from './campaign-book-row';
import { readOpenBookIds } from './read-open-book-ids';
import { useLockCampaignBookMutation } from './use-lock-campaign-book-mutation';
import { useOrderCampaignBooksMutation } from './use-order-campaign-books-mutation';
import { useUnlockCampaignBookMutation } from './use-unlock-campaign-book-mutation';

function CampaignBookList({ campaign: campaignKey }: { campaign: campaignBooksSection_campaign$key }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const unlock = useUnlockCampaignBookMutation();
  const lock = useLockCampaignBookMutation();
  const order = useOrderCampaignBooksMutation();
  const environment = useRelayEnvironment();
  const { enqueue, isProcessing } = useMutationQueue();
  const [draftOrder, setDraftOrder] = useState<readonly string[] | null>(null);
  const [changedBookId, setChangedBookId] = useState<string | null>(null);
  const isSwitchPending = useRef(false);
  const lastOrder = useRef<readonly string[] | null>(null);
  const campaign = useFragment(
    graphql`
      fragment campaignBooksSection_campaign on Campaign @argumentDefinitions(locale: { type: "String!" }) {
        id
        hasImportedBooks
        hasBookOrder
        books(locale: $locale) {
          id
          bookId
          name
          isOpen
          ...campaignBookRow_book
        }
        ...campaignBookConflicts_campaign @arguments(locale: $locale)
      }
    `,
    campaignKey,
  );
  const { id: campaignId, books, hasBookOrder } = campaign;
  const openBooks = books.filter(({ isOpen }) => isOpen);
  const shownBooks = draftOrder
    ? openBooks.toSorted((left, right) => draftOrder.indexOf(left.bookId) - draftOrder.indexOf(right.bookId))
    : openBooks;
  const isSortable = openBooks.length > 1;

  const change = (bookId: string, checked: boolean) => {
    const { execute } = checked ? unlock : lock;

    setChangedBookId(bookId);
    if (isSwitchPending.current) {
      return;
    }

    isSwitchPending.current = true;
    void enqueue(() => execute({ campaignId, bookId, locale }))
      .catch(showError)
      .finally(() => {
        isSwitchPending.current = false;
      });
  };

  const sendOrder = async (bookIds: readonly string[]) => {
    const openBookIds = readOpenBookIds(environment, { id: campaignId, locale });
    const stillOpen = openBookIds ? bookIds.filter((bookId) => openBookIds.has(bookId)) : bookIds;

    if (stillOpen.length > 0 || bookIds.length === 0) {
      await order.execute({ campaignId, bookIds: stillOpen, locale });
    }
  };

  const saveOrder = (bookIds: readonly string[]) => {
    const draft = bookIds.length > 0 ? bookIds : null;

    lastOrder.current = draft;
    setDraftOrder(draft);
    void enqueue(() => sendOrder(bookIds))
      .catch(showError)
      .finally(() => {
        if (lastOrder.current === draft) {
          setDraftOrder(null);
        }
      });
  };

  const move = (bookId: string, toIndex: number) =>
    saveOrder(
      shownBooks
        .map((book) => book.bookId)
        .filter((id) => id !== bookId)
        .toSpliced(toIndex, 0, bookId),
    );

  const orderByDate = () => {
    const previous = shownBooks.map(({ bookId }) => bookId);

    saveOrder([]);
    showUndo({ title: t`The newest book applies first again`, onUndo: () => saveOrder(previous) });
  };

  if (books.length === 0) {
    return (
      <SettingsSectionBody>
        <EmptyState
          icon={<BookLock />}
          title={campaign.hasImportedBooks ? t`No books assigned to you` : t`No book for this rule system`}
          description={
            campaign.hasImportedBooks
              ? t`Only administrators assign books. Ask one to assign a book to you, then unlock it here. Until then everyone in the campaign sees the open rules (SRD).`
              : t`The server has no book for the rule system of this campaign. An administrator has to import one first. Until then everyone sees the open rules (SRD).`
          }
        />
      </SettingsSectionBody>
    );
  }

  const row = (book: (typeof books)[number]) => (
    <CampaignBookRow
      key={book.id}
      book={book}
      isProcessing={isProcessing}
      restoresFocus={changedBookId === book.bookId}
      onChange={change}
    />
  );

  return (
    <>
      {isSortable && (
        <>
          <SettingRow
            label={t`Order of the books`}
            hint={
              hasBookOrder
                ? t`When two books define the same entry differently, the upper one applies. You set this order.`
                : t`When two books define the same entry differently, the upper one applies. The newest book is at the top until you change the order.`
            }
          >
            {hasBookOrder && <Button size={ControlSize.Small} onClick={orderByDate}>{t`Order by date`}</Button>}
          </SettingRow>
          <SortableList
            label={t`Unlocked books`}
            items={shownBooks.map((book) => ({ id: book.bookId, label: book.name, content: row(book) }))}
            onMove={move}
            moveUpLabel={(name) => t`Move ${name} up`}
            moveDownLabel={(name) => t`Move ${name} down`}
            moveAnnouncement={(name, position, count) => t`${name} moved to position ${position} of ${count}`}
          />
        </>
      )}
      {books.filter(({ isOpen }) => !isSortable || !isOpen).map(row)}
      <CampaignBookConflicts campaign={campaign} />
    </>
  );
}

function CampaignBooks({ campaignId }: { campaignId: string }) {
  const { locale } = useLocale();
  const { campaign } = useRevisitedQuery<campaignBooksSectionQuery>(
    graphql`
      query campaignBooksSectionQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          ...campaignBooksSection_campaign @arguments(locale: $locale)
        }
      }
    `,
    { id: campaignId, locale },
  );

  return campaign ? <CampaignBookList campaign={campaign} /> : null;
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
