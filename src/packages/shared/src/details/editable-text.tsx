import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { type FormEvent, type RefObject, useEffect, useRef } from 'react';

import {
  AppThemeScope,
  Button,
  ButtonVariant,
  Field,
  Text,
  Textarea,
  TextColor,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { ChangePencil } from '../features/change-pencil';
import { MarkdownInput } from '../markdown/markdown-input';
import { MarkdownText } from '../markdown/markdown-text';
import { AddSlot, PlainText, TextActions, TextForm, TextHead, TextRoot, TextShown } from './editable-text.styled';
import { useLengthError } from './use-length-error';

const textRows = 4;

export type EditableTextProps = {
  name: string;
  value: string;
  draft: string | null;
  isMarkdown: boolean;
  maxLength?: number;
  canEdit: boolean;
  canSave: boolean;
  isSaving: boolean;
  takesFocus: boolean;
  emptyText?: string;
  hidesName?: boolean;
  outsidePencil?: RefObject<HTMLSpanElement | null>;
  onFocusTaken: () => void;
  onEdit: () => void;
  onChange: (text: string) => void;
  onCancel: () => void;
  onSave: () => void;
};

export function EditableText(props: EditableTextProps) {
  const { name, value, draft, isMarkdown, canEdit, hidesName = false, outsidePencil, takesFocus } = props;
  const { onFocusTaken, onEdit } = props;
  const { t } = useLingui();
  const lengthError = useLengthError();
  const trigger = useRef<HTMLSpanElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const isEditing = draft !== null;
  const wasEditing = useRef(isEditing);

  useEffect(() => {
    if (wasEditing.current && !isEditing && (document.activeElement ?? document.body) === document.body) {
      (outsidePencil?.current ?? trigger.current)?.querySelector('button')?.focus();
    }
    wasEditing.current = isEditing;
  }, [isEditing, outsidePencil]);

  useEffect(() => {
    if (takesFocus && isEditing) {
      form.current?.querySelector<HTMLElement>('textarea, [contenteditable="true"]')?.focus();
      onFocusTaken();
    }
  }, [isEditing, onFocusTaken, takesFocus]);

  if (draft !== null) {
    const error = lengthError(draft, props.maxLength);
    const isBlocked = error !== undefined || !props.canSave;
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (!isBlocked && !props.isSaving) {
        props.onSave();
      }
    };

    return (
      <TextRoot>
        <TextForm ref={form} onSubmit={submit} noValidate>
          <AppThemeScope>
            <Field label={hidesName ? <VisuallyHidden>{name}</VisuallyHidden> : name} error={error}>
              {isMarkdown ? (
                <MarkdownInput value={draft} onChange={props.onChange} />
              ) : (
                <Textarea
                  autoResize
                  minRows={textRows}
                  value={draft}
                  onChange={(event) => props.onChange(event.target.value)}
                />
              )}
            </Field>
            <TextActions>
              <Button type="button" variant={ButtonVariant.Ghost} disabled={props.isSaving} onClick={props.onCancel}>
                {t`Cancel`}
              </Button>
              <Button type="submit" variant={ButtonVariant.Primary} disabled={isBlocked} isLoading={props.isSaving}>
                {t`Save`}
              </Button>
            </TextActions>
          </AppThemeScope>
        </TextForm>
      </TextRoot>
    );
  }

  const hasText = value.trim() !== '';
  const hasPencil = canEdit && hasText && !outsidePencil;

  return (
    <TextRoot>
      {!hidesName && (
        <TextHead>
          <span>{name}</span>
          {hasPencil && (
            <span ref={trigger}>
              <ChangePencil name={name} onClick={onEdit} />
            </span>
          )}
        </TextHead>
      )}
      {hasText ? (
        <TextShown>{isMarkdown ? <MarkdownText>{value}</MarkdownText> : <PlainText>{value}</PlainText>}</TextShown>
      ) : canEdit ? (
        <AddSlot ref={trigger}>
          <Button variant={ButtonVariant.Ghost} iconStart={<Plus aria-hidden />} onClick={onEdit}>
            {t`Add ${name}`}
          </Button>
        </AddSlot>
      ) : (
        <Text color={TextColor.Muted}>{props.emptyText}</Text>
      )}
    </TextRoot>
  );
}
