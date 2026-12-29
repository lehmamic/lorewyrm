import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { type FormEvent, type ReactNode, type RefObject, useEffect, useRef } from 'react';

import {
  Alert,
  AppThemeScope,
  Button,
  ButtonVariant,
  Field,
  Text,
  Textarea,
  TextColor,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { ChangePencil } from '../features/change-pencil';
import { MarkdownInput } from '../markdown/markdown-input';
import { MarkdownText } from '../markdown/markdown-text';
import { AddSlot, PlainText, TextActions, TextForm, TextHead, TextRoot, TextShown } from './editable-text.styled';
import { useLengthError } from './use-length-error';
import type { TextDraft } from './use-text-drafts';

const textRows = 4;

export type EditableTextProps = {
  name: string;
  value: string;
  draft: TextDraft | null;
  isMarkdown: boolean;
  maxLength?: number;
  canEdit: boolean;
  canSave: boolean;
  isSaving: boolean;
  takesFocus: boolean;
  emptyText?: string;
  hidesName?: boolean;
  outsidePencil?: RefObject<HTMLSpanElement | null>;
  addLabel?: string;
  error?: string;
  // Only the buttons take the look of the app, the field keeps the one of the sheet
  keepsSheetLook?: boolean;
  onFocusTaken: () => void;
  onEdit: () => void;
  onChange: (text: string) => void;
  onCancel: () => void;
  onSave: () => void;
};

export function EditableText(props: EditableTextProps) {
  const { name, value, draft, isMarkdown, canEdit, hidesName = false, outsidePencil, takesFocus } = props;
  const { onFocusTaken, onEdit, addLabel, keepsSheetLook = false } = props;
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
    const error = lengthError(draft.value, props.maxLength) ?? props.error;
    const isOutdated = !props.isSaving && value.trim() !== draft.base.trim() && value.trim() !== draft.value.trim();
    const isBlocked = error !== undefined || !props.canSave;
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (!isBlocked && !props.isSaving) {
        props.onSave();
      }
    };

    const field = (
      <Field label={hidesName ? <VisuallyHidden>{name}</VisuallyHidden> : name} error={error}>
        {isMarkdown ? (
          <MarkdownInput value={draft.value} onChange={props.onChange} />
        ) : (
          <Textarea
            autoResize
            minRows={textRows}
            value={draft.value}
            onChange={(event) => props.onChange(event.target.value)}
          />
        )}
      </Field>
    );
    const buttons = (
      <TextActions>
        <AppThemeScope>
          <Button type="button" variant={ButtonVariant.Ghost} disabled={props.isSaving} onClick={props.onCancel}>
            {t`Cancel`}
          </Button>
          <Button type="submit" variant={ButtonVariant.Primary} disabled={isBlocked} isLoading={props.isSaving}>
            {t`Save`}
          </Button>
        </AppThemeScope>
      </TextActions>
    );

    return (
      <TextRoot>
        <TextForm ref={form} onSubmit={submit} noValidate>
          {keepsSheetLook ? field : <AppThemeScope>{field}</AppThemeScope>}
          {isOutdated && (
            <AppThemeScope>
              <Alert
                tone={Tone.Warning}
                title={t`This text was changed in the meantime`}
                description={value.trim() ? t`Saving replaces the text below.` : t`It is empty now.`}
              >
                {value.trim() && (isMarkdown ? <MarkdownText>{value}</MarkdownText> : <PlainText>{value}</PlainText>)}
              </Alert>
            </AppThemeScope>
          )}
          {buttons}
        </TextForm>
      </TextRoot>
    );
  }

  const hasText = value.trim() !== '';
  const hasPencil = canEdit && hasText && !outsidePencil;
  const inLook = (button: ReactNode) => (keepsSheetLook ? <AppThemeScope>{button}</AppThemeScope> : button);

  return (
    <TextRoot>
      {!hidesName && (
        <TextHead>
          <span>{name}</span>
          {hasPencil && <span ref={trigger}>{inLook(<ChangePencil name={name} onClick={onEdit} />)}</span>}
        </TextHead>
      )}
      {hasText ? (
        <TextShown>{isMarkdown ? <MarkdownText>{value}</MarkdownText> : <PlainText>{value}</PlainText>}</TextShown>
      ) : canEdit ? (
        <AddSlot ref={trigger}>
          {inLook(
            <Button variant={ButtonVariant.Ghost} iconStart={<Plus aria-hidden />} onClick={onEdit}>
              {addLabel ?? t`Add ${name}`}
            </Button>,
          )}
        </AddSlot>
      ) : (
        <Text color={TextColor.Muted}>{props.emptyText}</Text>
      )}
    </TextRoot>
  );
}
