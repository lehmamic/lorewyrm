import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Switch, Text, TextColor, TextSize, TextWeight } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { bookOwnerRow_owner$key } from './__generated__/bookOwnerRow_owner.graphql';
import { BookOwnerIdentity, BookOwnerRoot, BookOwnerSwitches } from './book-owner-row.styled';
import { useAssignBookMutation } from './use-assign-book-mutation';
import { useRevokeBookMutation } from './use-revoke-book-mutation';

export type BookOption = {
  readonly id: string;
  readonly name: string;
};

type BookOwnerRowProps = {
  owner: bookOwnerRow_owner$key;
  books: readonly BookOption[];
  onlyBook: BookOption | null;
};

export function BookOwnerRow({ owner, books, onlyBook }: BookOwnerRowProps) {
  const { t } = useLingui();
  const nameId = useId();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const assign = useAssignBookMutation();
  const revoke = useRevokeBookMutation();
  const { enqueue, runWhenIdle, isProcessing } = useMutationQueue();
  const data = useFragment(
    graphql`
      fragment bookOwnerRow_owner on BookOwner {
        id
        displayName
        email
        bookIds
      }
    `,
    owner,
  );
  const name = data.displayName ?? data.email ?? t`Unnamed user`;
  const withoutPack = data.bookIds.filter((id) => books.every((book) => book.id !== id));
  const options = onlyBook ? [onlyBook] : [...books, ...withoutPack.map((id) => ({ id, name: id }))];

  const change = (book: BookOption, checked: boolean) => {
    const variables = { userId: data.id, bookId: book.id };
    const bookName = book.name;

    const assignBook = () => assign.execute(variables);
    const revokeBook = async () => {
      await revoke.execute(variables);
      showUndo({
        title: t`Revoked ${bookName} from ${name}`,
        onUndo: () => void enqueue(assignBook).catch(showError),
      });
    };

    void runWhenIdle(checked ? assignBook : revokeBook).catch(showError);
  };

  return (
    <BookOwnerRoot role="group" aria-labelledby={nameId}>
      <BookOwnerIdentity>
        <Text id={nameId} size={TextSize.Small} weight={TextWeight.Medium}>
          {name}
        </Text>
        <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
          {data.email ?? t`No email`}
        </Text>
      </BookOwnerIdentity>
      <BookOwnerSwitches>
        {options.map((book) => (
          <Switch
            key={book.id}
            label={book.name}
            aria-busy={isProcessing}
            checked={data.bookIds.includes(book.id)}
            onCheckedChange={(checked) => change(book, checked)}
          />
        ))}
      </BookOwnerSwitches>
    </BookOwnerRoot>
  );
}
