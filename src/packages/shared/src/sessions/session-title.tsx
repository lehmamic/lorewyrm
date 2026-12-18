import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

import { ControlSize, Heading, IconButton, Input } from '@dm-tool/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { TitleRow } from './session-detail.styled';
import { useRenameSessionMutation } from './use-rename-session-mutation';

const maxTitleLength = 120;

type SessionTitleProps = {
  id: string;
  title: string;
  canEdit: boolean;
};

export function SessionTitle({ id, title, canEdit }: SessionTitleProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { execute } = useRenameSessionMutation();
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    const next = draft?.trim();
    setDraft(null);

    if (next && next !== title) {
      execute({ input: { id, title: next } }).catch(showError);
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
