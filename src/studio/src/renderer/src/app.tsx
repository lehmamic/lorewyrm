import { Logo, LogoSize, ThemeProvider, Toaster } from '@dm-tool/design-system';
import { HomePage } from '@dm-tool/shared';

export function App() {
  return (
    <ThemeProvider storageKey="dm-tool-theme">
      <HomePage title="Lorewyrm Studio" logo={<Logo size={LogoSize.Large} />} />
      <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
    </ThemeProvider>
  );
}
