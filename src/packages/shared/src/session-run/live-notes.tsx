import { useLingui } from '@lingui/react/macro';

import { Field, Heading, HeadingSize, Text, TextColor, TextElement, TextSize } from '@lorewyrm/design-system';

import { MarkdownInput } from '../markdown/markdown-input';
import { ColumnHeader, NotesColumn } from './scene-tab.styled';
import { NotesStatus, type SessionNotes } from './use-session-notes';

export function LiveNotes({ notes: { text, status, write, flush } }: { notes: SessionNotes }) {
  const { t } = useLingui();
  const statusLabels: Record<string, string> = {
    [NotesStatus.Saved]: t`Saved`,
    [NotesStatus.Saving]: t`Saving…`,
    [NotesStatus.Failed]: t`Not saved`,
  };

  return (
    <NotesColumn aria-labelledby="run-notes-heading">
      <ColumnHeader>
        <Heading level={2} size={HeadingSize.Small} id="run-notes-heading">
          {t`Live notes`}
        </Heading>
        <Text
          as={TextElement.Span}
          size={TextSize.Small}
          color={status === NotesStatus.Failed ? TextColor.Danger : TextColor.Muted}
          role="status"
        >
          {statusLabels[status]}
        </Text>
      </ColumnHeader>
      <Field label={t`Notes of this session`}>
        <MarkdownInput value={text} onChange={write} onBlur={flush} minRows={10} />
      </Field>
    </NotesColumn>
  );
}
