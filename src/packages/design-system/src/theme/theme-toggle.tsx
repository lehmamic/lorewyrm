import { Button } from '../components/core/button';
import { Theme } from './theme';
import { useTheme } from './theme-provider';

export function ThemeToggle({ darkLabel, lightLabel }: { darkLabel: string; lightLabel: string }) {
  const { theme, setTheme } = useTheme();

  const isDark = theme === Theme.Dark;

  return (
    <Button variant="ghost" onClick={() => setTheme(isDark ? Theme.Light : Theme.Dark)}>
      {isDark ? lightLabel : darkLabel}
    </Button>
  );
}
