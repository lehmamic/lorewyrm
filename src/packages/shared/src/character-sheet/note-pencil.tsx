import type { RefObject } from 'react';

import { AppThemeScope } from '@lorewyrm/design-system';
import type { CharacterDraft, SheetField } from '@lorewyrm/plugin-api';

import { ChangePencil } from '../features/change-pencil';
import { noteBind, noteGroupOf, noteText } from './notes';
import { useNotesEditing } from './notes-context';
import { useSheetPlay } from './sheet-play';

type NotePencilProps = {
  field: SheetField;
  name: string;
  character: CharacterDraft;
  pencil: RefObject<HTMLSpanElement | null>;
};

export function NotePencil({ field, name, character, pencil }: NotePencilProps) {
  const play = useSheetPlay();
  const editing = useNotesEditing();
  const group = noteGroupOf(field);
  const bind = noteBind(group);
  const value = noteText(character.play, group);

  if (!play || !editing || !value.trim() || editing.drafts.has(bind)) {
    return null;
  }
  return (
    <span ref={pencil}>
      <AppThemeScope>
        <ChangePencil name={name} onClick={() => editing.edit(bind, value)} />
      </AppThemeScope>
    </span>
  );
}
