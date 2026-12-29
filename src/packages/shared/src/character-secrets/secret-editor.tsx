import { useLingui } from '@lingui/react/macro';
import { type FormEvent, type ReactNode, type Ref } from 'react';

import { AppThemeScope, Button, ButtonVariant, Field, Input } from '@lorewyrm/design-system';

import { useLengthError } from '../details/use-length-error';
import type { Drafts } from '../details/use-text-drafts';
import { MarkdownInput } from '../markdown/markdown-input';
import { type SecretContent, secretTextMaxLength, secretTitleMaxLength } from './secret-content';
import { SecretActions, SecretEditorFoot, SecretForm } from './secret-list.styled';

type SecretEditorProps = {
  id: string;
  label: string;
  content: SecretContent;
  editing: Drafts<SecretContent>;
  audience: ReactNode;
  ref: Ref<HTMLDivElement>;
  // Gets the content as it is stored
  onSave: (content: SecretContent) => Promise<unknown>;
};

export function SecretEditor({ id, label, content, editing, audience, ref, onSave }: SecretEditorProps) {
  const { t } = useLingui();
  const lengthError = useLengthError();
  const { title, text } = content;
  const titleError = lengthError(title.trim(), secretTitleMaxLength);
  const textError = lengthError(text, secretTextMaxLength);
  const isSaving = editing.saving.has(id);
  const isBlocked = Boolean(titleError ?? textError) || (!title.trim() && !text.trim());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isBlocked) {
      void editing.save(id, async (draft) => {
        await onSave({ title: draft.title.trim() || t`Untitled`, text: draft.text });
        return true;
      });
    }
  };

  return (
    <div ref={ref}>
      <SecretForm onSubmit={submit} aria-label={label} noValidate>
        <Field label={t`Title`} error={titleError} disabled={isSaving}>
          <Input value={title} onChange={(event) => editing.changeDraft(id, { title: event.target.value, text })} />
        </Field>
        <Field label={t`Text`} error={textError} disabled={isSaving}>
          <MarkdownInput value={text} onChange={(next) => editing.changeDraft(id, { title, text: next })} />
        </Field>
        <SecretEditorFoot>
          {audience}
          <SecretActions>
            <AppThemeScope>
              <Button variant={ButtonVariant.Ghost} disabled={isSaving} onClick={() => editing.cancel(id)}>
                {t`Cancel`}
              </Button>
              <Button type="submit" variant={ButtonVariant.Primary} disabled={isBlocked} isLoading={isSaving}>
                {t`Save`}
              </Button>
            </AppThemeScope>
          </SecretActions>
        </SecretEditorFoot>
      </SecretForm>
    </div>
  );
}
