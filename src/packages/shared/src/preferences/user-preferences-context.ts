import { createContext, useContext } from 'react';

import type { Theme } from '@lorewyrm/design-system';

import type { Locale } from '../i18n/locale';

export type SavedPreferences = {
  readonly theme: string | null | undefined;
  readonly locale: string | null | undefined;
  readonly studioHintDismissed: boolean | null | undefined;
};

export type UserPreferences = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  isStudioHintVisible: boolean;
  dismissStudioHint: () => void;
  adoptSaved: (saved: SavedPreferences) => void;
};

export const UserPreferencesContext = createContext<UserPreferences | null>(null);

export function useUserPreferences(): UserPreferences {
  const context = useContext(UserPreferencesContext);

  if (!context) {
    throw new Error('useUserPreferences must be used inside a UserPreferencesProvider');
  }

  return context;
}
