import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

import { ControlSize, Heading, IconButton, Input } from '@lorewyrm/design-system';

import { TitleRow } from './editable-title.styled';

export const maxTitleLength = 120;

export type EditableTitleProps = {
  title: string;
  canEdit: boolean;
  onSave: (title: string) => void;
};

export function EditableTitle({ title, canEdit, onSave }: EditableTitleProps) {
  const { t } = useLingui();
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    const next = draft?.trim();
    setDraft(null);

    if (next && next !== title) {
      onSave(next);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      save();
    } else if (event.key === 'Escape') {
      setDraft(null);
    }
  };

  if (draft !== null) {
    return (
      <Input
        aria-label={t`Title`}
        autoFocus
        maxLength={maxTitleLength}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={onKeyDown}
      />
    );
  }

  return (
    <TitleRow>
      <Heading level={2}>{title}</Heading>
      {canEdit && (
        <IconButton
          label={t`Rename ${title}`}
          icon={<Pencil aria-hidden />}
          size={ControlSize.Small}
          onClick={() => setDraft(title)}
        />
      )}
    </TitleRow>
  );
}
