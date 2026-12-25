import { useLingui } from '@lingui/react/macro';

import { ColorSwatchPicker, Field, ImagePicker } from '@lorewyrm/design-system';

import { useImageUpload } from '../images/use-image-upload';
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
  const cover = useImageUpload(value.coverImageId, (coverImageId) => onChange({ ...value, coverImageId }));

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
          previewUrl={cover.previewUrl}
          chooseLabel={t`Choose image`}
          replaceLabel={t`Replace image`}
          removeLabel={t`Remove image`}
          hint={t`PNG, JPEG or WebP. Large images are scaled down.`}
          isBusy={cover.isBusy}
          disabled={disabled}
          onSelect={(file) => void cover.select(file)}
          onRemove={() => onChange({ ...value, coverImageId: null })}
        />
      </Field>
    </>
  );
}
