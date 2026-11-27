import { Logo, LogoSize, LogoVariant, ThemeProvider, Toaster } from '@dm-tool/design-system';
import { HomePage } from '@dm-tool/shared';

export function App() {
  return (
    <ThemeProvider storageKey="dm-tool-theme">
      <HomePage title="Lorewyrm Studio" logo={<Logo variant={LogoVariant.Tile} size={LogoSize.Large} />} />
      <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
    </ThemeProvider>
  );
}
