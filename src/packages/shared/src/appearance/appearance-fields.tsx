import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import { ColorSwatchPicker, Field, ImagePicker, toast, Tone } from '@lorewyrm/design-system';

import { useCoverUrl } from '../images/image-url-context';
import { prepareImage } from '../images/prepare-image';
import { useUploadImageMutation } from '../images/use-upload-image-mutation';
import type { AppearanceDraft } from './appearance-draft';
import { useColorOptions } from './use-color-options';

type AppearanceFieldsProps = {
  value: AppearanceDraft;
  onChange: (value: AppearanceDraft) => void;
  disabled?: boolean;
};

export function AppearanceFields({ value, onChange, disabled }: AppearanceFieldsProps) {
  const { t } = useLingui();
  const colorOptions = useColorOptions();
  const upload = useUploadImageMutation();
  const [localPreview, setLocalPreview] = useState<{ id: string; url: string } | null>(null);
  const remotePreview = useCoverUrl(value.coverImageId);
  const previewUrl = localPreview && localPreview.id === value.coverImageId ? localPreview.url : remotePreview;
  const [isPreparing, setIsPreparing] = useState(false);
  const latest = useRef({ value, onChange });

  useEffect(() => {
    latest.current = { value, onChange };
  });

  const handleSelect = async (file: File) => {
    setIsPreparing(true);

    try {
      const prepared = await prepareImage(file);
      const response = await upload.execute(prepared);
      const imageId = response.uploadImage.imageId;

      if (imageId) {
        setLocalPreview({ id: imageId, url: `data:${prepared.contentType};base64,${prepared.data}` });
        latest.current.onChange({ ...latest.current.value, coverImageId: imageId });
      }
    } catch {
      toast({
        title: t`The image could not be uploaded`,
        description: t`Use a PNG, JPEG or WebP image.`,
        tone: Tone.Danger,
      });
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <>
      <Field label={t`Colour`} description={t`Used for markers and as the banner when there is no cover image.`}>
        <ColorSwatchPicker
          value={value.color}
          options={colorOptions}
          onValueChange={(color) => onChange({ ...value, color })}
          disabled={disabled}
        />
      </Field>
      <Field label={t`Cover image`} description={t`Optional. Replaces the colour on banners and cards.`}>
        <ImagePicker
          previewUrl={previewUrl}
          chooseLabel={t`Choose image`}
          replaceLabel={t`Replace image`}
          removeLabel={t`Remove image`}
          hint={t`PNG, JPEG or WebP. Large images are scaled down.`}
          isBusy={isPreparing || upload.isProcessing}
          disabled={disabled}
          onSelect={(file) => void handleSelect(file)}
          onRemove={() => onChange({ ...value, coverImageId: null })}
        />
      </Field>
    </>
  );
}
