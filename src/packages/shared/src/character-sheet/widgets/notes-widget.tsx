import { useLingui } from '@lingui/react/macro';

import { useLengthError } from '../../details/use-length-error';
import { EditableText } from '../../details/editable-text';
import { areNotesTooLong, noteBind, noteGroupOf, noteLimit, notePatch, noteText } from '../notes';
import { useNoteHeading, useNotesEditing } from '../notes-context';
import { useSheetPlay } from '../sheet-play';
import { NotesRoot } from './notes-widget.styled';
import type { WidgetProps } from './widget-props';

export function NotesWidget({ character, field, label }: WidgetProps) {
  const { t } = useLingui();
  const lengthError = useLengthError();
  const play = useSheetPlay();
  const editing = useNotesEditing();
  const heading = useNoteHeading();
  const group = noteGroupOf(field);
  const bind = noteBind(group);
  const value = noteText(character.play, group);
  const name = heading?.name ?? label;
  const draft = editing?.drafts.get(bind)?.text ?? null;
  const canEdit = play !== null && editing !== null;
  const isTooLongInAll =
    draft !== null && !lengthError(draft, noteLimit(group)) && areNotesTooLong(character.play, group, draft);

  const save = () =>
    void editing?.save(bind, async (text) => {
      const isSame = (text.trim() ? text : '') === value;
      return isSame || play!.changeWithUndo({ title: t`${name} changed`, patch: notePatch(group, text) });
    });

  return (
    <NotesRoot>
      <EditableText
        name={name}
        value={value}
        draft={draft}
        isMarkdown
        keepsSheetLook
        maxLength={noteLimit(group)}
        error={isTooLongInAll ? t`All groups together are too long. Shorten this group or another one.` : undefined}
        addLabel={group === null ? t`Add notes` : undefined}
        canEdit={canEdit}
        canSave={canEdit}
        isSaving={editing?.saving.has(bind) ?? false}
        takesFocus={editing?.focusing === bind}
        hidesName={heading !== null}
        outsidePencil={heading && value.trim() ? heading.pencil : undefined}
        onFocusTaken={() => editing?.focusTaken()}
        onEdit={() => editing?.edit(bind, value)}
        onChange={(text) => editing?.changeDraft(bind, text)}
        onCancel={() => editing?.cancel(bind)}
        onSave={save}
      />
    </NotesRoot>
  );
}
