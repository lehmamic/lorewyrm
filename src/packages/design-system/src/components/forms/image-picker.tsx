import { ImageIcon, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, type ReactNode, useId, useRef } from 'react';

import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import { ControlSize } from '../core/control-size';
import {
  HiddenFileInput,
  ImagePickerActions,
  ImagePickerBody,
  ImagePickerHint,
  ImagePickerRoot,
  ImagePreview,
} from './image-picker.styled';

export type ImagePickerProps = {
  previewUrl?: string | null;
  onSelect: (file: File) => void;
  onRemove?: () => void;
  chooseLabel: string;
  replaceLabel: string;
  removeLabel: string;
  hint?: string;
  accept?: string;
  isRound?: boolean;
  isBusy?: boolean;
  disabled?: boolean;
  action?: ReactNode;
};

export function ImagePicker({
  previewUrl,
  onSelect,
  onRemove,
  chooseLabel,
  replaceLabel,
  removeLabel,
  hint,
  accept = 'image/png,image/jpeg,image/webp',
  isRound,
  isBusy,
  disabled,
  action,
}: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (file) {
      onSelect(file);
    }
  };

  return (
    <ImagePickerRoot>
      <ImagePreview $isRound={isRound}>
        {previewUrl ? <img src={previewUrl} alt="" /> : <ImageIcon aria-hidden />}
      </ImagePreview>
      <ImagePickerBody>
        <ImagePickerActions>
          <Button
            type="button"
            size={ControlSize.Small}
            variant={ButtonVariant.Secondary}
            iconStart={<Upload aria-hidden />}
            isLoading={isBusy}
            disabled={disabled}
            aria-describedby={hint ? hintId : undefined}
            onClick={() => inputRef.current?.click()}
          >
            {previewUrl ? replaceLabel : chooseLabel}
          </Button>
          {action}
          {previewUrl && onRemove && (
            <Button
              type="button"
              size={ControlSize.Small}
              variant={ButtonVariant.Ghost}
              iconStart={<Trash2 aria-hidden />}
              disabled={disabled || isBusy}
              onClick={onRemove}
            >
              {removeLabel}
            </Button>
          )}
        </ImagePickerActions>
        {hint && <ImagePickerHint id={hintId}>{hint}</ImagePickerHint>}
      </ImagePickerBody>
      <HiddenFileInput ref={inputRef} type="file" accept={accept} tabIndex={-1} aria-hidden onChange={handleChange} />
    </ImagePickerRoot>
  );
}
