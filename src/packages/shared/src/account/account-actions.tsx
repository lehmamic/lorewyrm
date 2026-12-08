import { Button, ButtonVariant, Text, TextColor, TextElement, TextSize } from '@dm-tool/design-system';
import type { AccountUser } from './account-user';

export type AccountActionsProps = {
  user: AccountUser | null;
  isLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
};

export function AccountActions({ user, isLoading, onSignIn, onSignOut }: AccountActionsProps) {
  if (!user) {
    return (
      <Button variant={ButtonVariant.Primary} isLoading={isLoading} onClick={onSignIn}>
        Sign in
      </Button>
    );
  }

  return (
    <>
      <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
        {user.displayName}
      </Text>
      <Button variant={ButtonVariant.Ghost} onClick={onSignOut}>
        Sign out
      </Button>
    </>
  );
}
