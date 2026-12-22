import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { TooltipProvider } from '../components/overlays/tooltip';
import { Theme } from './theme';

type ResolvedTheme = Exclude<Theme, 'system'>;

type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const darkQuery = '(prefers-color-scheme: dark)';

function readStoredTheme(storageKey: string | undefined): Theme | null {
  if (!storageKey) {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(storageKey);
    return stored === Theme.Dark || stored === Theme.Light || stored === Theme.System ? stored : null;
  } catch {
    return null;
  }
}

function systemTheme(): ResolvedTheme {
  return (window.matchMedia(darkQuery).matches ? Theme.Dark : Theme.Light) as ResolvedTheme;
}

type ThemeProviderProps = {
  children: ReactNode;
  initialTheme?: Theme;
  storageKey?: string;
};

export function ThemeProvider({ children, initialTheme = Theme.Dark, storageKey }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(() => readStoredTheme(storageKey) ?? initialTheme);
  const [system, setSystem] = useState<ResolvedTheme>(() => systemTheme());

  useEffect(() => {
    const query = window.matchMedia(darkQuery);
    const update = () => setSystem((query.matches ? Theme.Dark : Theme.Light) as ResolvedTheme);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const resolvedTheme = theme === Theme.System ? system : (theme as ResolvedTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next);

      if (storageKey) {
        try {
          window.localStorage.setItem(storageKey, next);
        } catch {
          return;
        }
      }
    },
    [storageKey],
  );

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={value}>
      <TooltipProvider>{children}</TooltipProvider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }

  return context;
}
