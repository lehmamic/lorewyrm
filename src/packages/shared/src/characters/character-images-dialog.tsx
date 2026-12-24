import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  ImageCropper,
  ImagePicker,
  initialCrop,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { acceptedImageTypes, toBase64 } from '../images/prepare-image';
import { useImageErrorToast, useImageUpload } from '../images/use-image-upload';
import type { characterImagesDialog_character$key } from './__generated__/characterImagesDialog_character.graphql';
import { useChangeCharacterImagesMutation } from './use-change-character-images-mutation';
import { useCharacterLabels } from './use-character-labels';

const maxAvatarEdge = 512;

type PickedFile = { file: File; url: string };

type CharacterImagesDialogProps = {
  character: characterImagesDialog_character$key;
  onClose: () => void;
};

export function CharacterImagesDialog({ character: characterRef, onClose }: CharacterImagesDialogProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const showError = useErrorToast();
  const showImageError = useImageErrorToast();
  const change = useChangeCharacterImagesMutation();
  const character = useFragment(
    graphql`
      fragment characterImagesDialog_character on Character {
        id
        name
        images {
          avatarImageId
          coverImageId
        }
      }
    `,
    characterRef,
  );
  const [draft, setDraft] = useState(() => ({
    avatarImageId: character.images.avatarImageId ?? null,
    coverImageId: character.images.coverImageId ?? null,
  }));
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [crop, setCrop] = useState(initialCrop);
  const avatar = useImageUpload(draft.avatarImageId, (avatarImageId) =>
    setDraft((current) => ({ ...current, avatarImageId })),
  );
  const cover = useImageUpload(draft.coverImageId, (coverImageId) =>
    setDraft((current) => ({ ...current, coverImageId })),
  );
  const name = characterName(character.name);
  const hint = t`PNG, JPEG or WebP. Large images are scaled down.`;

  const pickAvatar = async (file: File) => {
    if (!acceptedImageTypes.includes(file.type)) {
      showImageError();
      return;
    }
    const url = `data:${file.type};base64,${await toBase64(file)}`;
    setCrop(initialCrop);
    setPicked({ file, url });
  };

  const cutSection = ({ file }: PickedFile) => {
    setPicked(null);
    void avatar.select(file, { crop, maxEdge: maxAvatarEdge });
  };

  const save = async () => {
    try {
      await change.execute({ input: { id: character.id, images: draft } });
      onClose();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t`Close`}>
        <DialogHeader>
          <DialogTitle>{picked ? t`Choose the section` : t`Avatar and cover`}</DialogTitle>
          <DialogDescription>
            {picked ? t`Drag the picture or use the sliders. The circle shows the avatar.` : t`Pictures of ${name}.`}
          </DialogDescription>
        </DialogHeader>
        {picked ? (
          <>
            <DialogBody>
              <ImageCropper
                src={picked.url}
                value={crop}
                onChange={setCrop}
                zoomLabel={t`Zoom`}
                horizontalLabel={t`Horizontal position`}
                verticalLabel={t`Vertical position`}
              />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant={ButtonVariant.Ghost} onClick={() => setPicked(null)}>
                {t`Back`}
              </Button>
              <Button type="button" variant={ButtonVariant.Primary} onClick={() => cutSection(picked)}>
                {t`Use section`}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogBody>
              <Field label={t`Avatar`} description={t`Optional. Shown round next to the name.`}>
                <ImagePicker
                  isRound
                  previewUrl={avatar.previewUrl}
                  chooseLabel={t`Choose avatar`}
                  replaceLabel={t`Replace avatar`}
                  removeLabel={t`Remove avatar`}
                  hint={hint}
                  isBusy={avatar.isBusy}
                  onSelect={(file) => void pickAvatar(file)}
                  onRemove={() => setDraft((current) => ({ ...current, avatarImageId: null }))}
                />
              </Field>
              <Field
                label={t`Cover image`}
                description={t`Optional. The background of the head of the character page.`}
              >
                <ImagePicker
                  previewUrl={cover.previewUrl}
                  chooseLabel={t`Choose cover`}
                  replaceLabel={t`Replace cover`}
                  removeLabel={t`Remove cover`}
                  hint={hint}
                  isBusy={cover.isBusy}
                  onSelect={(file) => void cover.select(file)}
                  onRemove={() => setDraft((current) => ({ ...current, coverImageId: null }))}
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
                {t`Cancel`}
              </Button>
              <Button
                type="button"
                variant={ButtonVariant.Primary}
                disabled={avatar.isBusy || cover.isBusy}
                isLoading={change.isProcessing}
                onClick={() => void save()}
              >
                {t`Save`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
