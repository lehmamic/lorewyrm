import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';

import { useCoverUrl } from './image-url-context';
import { prepareImage, type PrepareImageOptions } from './prepare-image';
import { useUploadImageMutation } from './use-upload-image-mutation';

export function useImageErrorToast() {
  const { t } = useLingui();

  return () =>
    toast({
      title: t`The image could not be uploaded`,
      description: t`Use a PNG, JPEG or WebP image.`,
      tone: Tone.Danger,
    });
}

export function useImageUpload(imageId: string | null, onUploaded: (imageId: string) => void) {
  const upload = useUploadImageMutation();
  const showError = useImageErrorToast();
  const [localPreview, setLocalPreview] = useState<{ id: string; url: string } | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const remoteUrl = useCoverUrl(imageId);
  const latest = useRef(onUploaded);

  useEffect(() => {
    latest.current = onUploaded;
  });

  const select = async (file: File, options?: PrepareImageOptions): Promise<boolean> => {
    setIsPreparing(true);

    try {
      const prepared = await prepareImage(file, options);
      const response = await upload.execute(prepared);
      const uploadedId = response.uploadImage.imageId;

      if (uploadedId) {
        setLocalPreview({ id: uploadedId, url: `data:${prepared.contentType};base64,${prepared.data}` });
        latest.current(uploadedId);
      }
      return Boolean(uploadedId);
    } catch {
      showError();
      return false;
    } finally {
      setIsPreparing(false);
    }
  };

  return {
    previewUrl: localPreview && localPreview.id === imageId ? localPreview.url : remoteUrl,
    isBusy: isPreparing || upload.isProcessing,
    select,
  };
}
