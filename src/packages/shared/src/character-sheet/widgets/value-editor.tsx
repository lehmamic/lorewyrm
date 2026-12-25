import { useLingui } from '@lingui/react/macro';

import type { CharacterDraft, SheetField } from '@lorewyrm/plugin-api';

import { type SheetPlay, useSheetPlay } from '../sheet-play';
import { ValuePopover } from './value-popover';

type ValueEditorProps = {
  edit: SheetField['edit'];
  valueKey: string;
  label: string;
  value: number | null;
  character: CharacterDraft;
};

export function isOverridden(character: CharacterDraft, key: string): boolean {
  return character.play?.overrides?.[key] !== undefined;
}

export function useEditingPlay(edit: SheetField['edit']): SheetPlay | null {
  const play = useSheetPlay();
  return !edit || (edit === 'override' && play?.isFrozen) ? null : play;
}

export function ValueEditor({ edit, valueKey, label, value, character }: ValueEditorProps) {
  const { t } = useLingui();
  const play = useEditingPlay(edit);
  const part = edit === 'override' ? 'overrides' : 'values';

  if (!play) {
    return null;
  }
  return (
    <ValuePopover
      label={t`Change ${label}`}
      fieldLabel={label}
      value={value}
      submitLabel={t`Save`}
      onSubmit={(next) => play.change({ [part]: { [valueKey]: next } })}
      onReset={
        edit === 'override' && isOverridden(character, valueKey)
          ? () => play.change({ overrides: { [valueKey]: null } })
          : undefined
      }
    />
  );
}
