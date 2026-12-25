import { useLingui } from '@lingui/react/macro';
import { RotateCcw } from 'lucide-react';

import {
  AppShellActions,
  AppShellHeader,
  ControlSize,
  dismissToast,
  IconButton,
  SegmentedControl,
  Select,
  ThemeToggle,
  useToasts,
} from '@lorewyrm/design-system';
import { isLocale, type Locale, localeNames, locales } from '@lorewyrm/shared/character-sheet';

import { BarCharacter } from './preview.styled';
import type { PreviewCharacter } from './protocol';

type PreviewBarProps = {
  characters: PreviewCharacter[];
  character: PreviewCharacter | null;
  onCharacterChange: (id: string) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onReset: () => void;
};

export function PreviewBar({
  characters,
  character,
  onCharacterChange,
  locale,
  onLocaleChange,
  onReset,
}: PreviewBarProps) {
  const { t } = useLingui();
  const toasts = useToasts();
  const reset = () => {
    // Why: an open undo would change the character that was just reset.
    toasts.forEach(({ id }) => dismissToast(id));
    onReset();
  };

  return (
    <AppShellHeader>
      {characters.length > 1 && (
        <BarCharacter>
          <Select
            aria-label={t`Character`}
            size={ControlSize.Small}
            value={character?.id ?? ''}
            onValueChange={onCharacterChange}
            options={characters.map(({ id, label }) => ({ value: id, label }))}
          />
        </BarCharacter>
      )}
      <AppShellActions>
        <SegmentedControl
          aria-label={t`Language`}
          size={ControlSize.Small}
          value={locale}
          onValueChange={(next) => isLocale(next) && onLocaleChange(next)}
          options={locales.map((value) => ({
            value,
            label: value.toUpperCase(),
            'aria-label': localeNames[value],
          }))}
        />
        <ThemeToggle darkLabel={t`Dark mode`} lightLabel={t`Light mode`} />
        <IconButton
          label={t`Reset the character`}
          icon={<RotateCcw aria-hidden />}
          disabled={!character}
          onClick={reset}
        />
      </AppShellActions>
    </AppShellHeader>
  );
}
