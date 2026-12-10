import type { AccountUser } from '../account/account-user';

export type AppSession = {
  user: AccountUser | null;
  isLoading: boolean;
  signIn: () => void;
  signOut: () => void;
};
