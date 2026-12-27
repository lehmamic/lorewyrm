import { useLingui } from '@lingui/react/macro';
import { Download, RotateCcw, UserRoundPlus, X } from 'lucide-react';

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
  // Missing where there is nothing to do.
  onNewCharacter?: () => void;
  onCloseWorkflow?: () => void;
  onSaveFile?: () => void;
};

export function PreviewBar({
  characters,
  character,
  onCharacterChange,
  locale,
  onLocaleChange,
  onReset,
  onNewCharacter,
  onCloseWorkflow,
  onSaveFile,
}: PreviewBarProps) {
  const { t } = useLingui();
  const toasts = useToasts();
  // Why: an open undo belongs to the sheet that is replaced.
  const replacing = (replace: () => void) => () => {
    toasts.forEach(({ id }) => dismissToast(id));
    replace();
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
        {onCloseWorkflow && (
          <IconButton label={t`Close the workflow`} icon={<X aria-hidden />} onClick={replacing(onCloseWorkflow)} />
        )}
        {onNewCharacter && (
          <IconButton
            label={t`Create a new character`}
            icon={<UserRoundPlus aria-hidden />}
            onClick={replacing(onNewCharacter)}
          />
        )}
        {onSaveFile && <IconButton label={t`Save as a file`} icon={<Download aria-hidden />} onClick={onSaveFile} />}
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
          onClick={replacing(onReset)}
        />
      </AppShellActions>
    </AppShellHeader>
  );
}
