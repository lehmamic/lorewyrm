import { ThemeProvider } from '@dm-tool/design-system';
import { HomePage } from '@dm-tool/shared';

export function App() {
  return (
    <ThemeProvider>
      <HomePage title="DM Tool Studio" />
    </ThemeProvider>
  );
}
