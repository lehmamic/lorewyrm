import { useLingui } from '@lingui/react/macro';
import { Download, Ellipsis, RotateCcw, UserRoundPlus, X } from 'lucide-react';
import type { ReactElement } from 'react';

import {
  AppShellActions,
  AppShellHeader,
  ControlSize,
  dismissToast,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  SegmentedControl,
  Select,
  ThemeToggle,
  useMediaQuery,
  useToasts,
  viewport,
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

type BarAction = { label: string; icon: ReactElement; disabled?: boolean; run: () => void };

function ActionButton({ label, icon, disabled, run }: BarAction) {
  return <IconButton label={label} icon={icon} disabled={disabled} onClick={run} />;
}

// Why: on a phone the buttons would leave no room for the name of the character.
function ActionMenu({ label, actions }: { label: string; actions: readonly BarAction[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={label} icon={<Ellipsis aria-hidden />} tooltip={false} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((action) => (
          <DropdownMenuItem key={action.label} icon={action.icon} disabled={action.disabled} onSelect={action.run}>
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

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

  const isPhone = useMediaQuery(viewport.phone);
  const close: BarAction | null = onCloseWorkflow
    ? { label: t`Close the workflow`, icon: <X aria-hidden />, run: replacing(onCloseWorkflow) }
    : null;
  const create: BarAction | null = onNewCharacter
    ? { label: t`Create a new character`, icon: <UserRoundPlus aria-hidden />, run: replacing(onNewCharacter) }
    : null;
  const save: BarAction | null = onSaveFile
    ? { label: t`Save as a file`, icon: <Download aria-hidden />, run: onSaveFile }
    : null;
  const reset: BarAction = {
    label: t`Reset the character`,
    icon: <RotateCcw aria-hidden />,
    disabled: !character,
    run: replacing(onReset),
  };
  const leading = [close, create, save].filter((action) => action !== null);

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
        {!isPhone && leading.map((action) => <ActionButton key={action.label} {...action} />)}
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
        {isPhone ? <ActionMenu label={t`More actions`} actions={[...leading, reset]} /> : <ActionButton {...reset} />}
      </AppShellActions>
    </AppShellHeader>
  );
}
