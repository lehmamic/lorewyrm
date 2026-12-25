import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { AppThemeScope, Button, ButtonVariant, Field, Text, TextColor } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../../app-steering/unsaved-input-context';
import { MarkdownInput } from '../../markdown/markdown-input';
import { MarkdownText } from '../../markdown/markdown-text';
import { useSheetPlay } from '../sheet-play';
import { NotesActions, NotesRoot } from './notes-widget.styled';
import type { WidgetProps } from './widget-props';

export function NotesWidget({ character, label }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const notes = character.play?.notes ?? '';
  const [draft, setDraft] = useState<string | null>(null);
  useAnnounceUnsavedInput(draft !== null && draft !== notes);

  if (draft !== null && play) {
    return (
      <NotesRoot>
        <Field label={label}>
          <MarkdownInput value={draft} onChange={setDraft} />
        </Field>
        <NotesActions>
          <AppThemeScope>
            <Button variant={ButtonVariant.Ghost} onClick={() => setDraft(null)}>
              {t`Cancel`}
            </Button>
            <Button
              variant={ButtonVariant.Primary}
              onClick={() => {
                play.change({ notes: draft || null });
                setDraft(null);
              }}
            >
              {t`Save`}
            </Button>
          </AppThemeScope>
        </NotesActions>
      </NotesRoot>
    );
  }
  return (
    <NotesRoot>
      {notes ? <MarkdownText>{notes}</MarkdownText> : <Text color={TextColor.Muted}>{t`No notes yet.`}</Text>}
      {play && (
        <NotesActions>
          <AppThemeScope>
            <Button onClick={() => setDraft(notes)}>{notes ? t`Edit notes` : t`Write notes`}</Button>
          </AppThemeScope>
        </NotesActions>
      )}
    </NotesRoot>
  );
}
