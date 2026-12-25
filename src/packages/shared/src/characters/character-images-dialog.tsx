import { useLingui } from '@lingui/react/macro';
import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Button,
  ButtonVariant,
  ControlSize,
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
  Spinner,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { type GeneratedPicture, type ImageGeneratorProps, useImageGenerator } from '../images/image-generator-context';
import { acceptedImageTypes, toBase64 } from '../images/prepare-image';
import { useImageErrorToast, useImageUpload } from '../images/use-image-upload';
import type { characterImagesDialog_character$key } from './__generated__/characterImagesDialog_character.graphql';
import { useChangeCharacterImagesMutation } from './use-change-character-images-mutation';
import { useCharacterLabels } from './use-character-labels';
import { useLoadCharacterImagePrompt } from './use-load-character-image-prompt';

const maxAvatarEdge = 512;

type Shape = ImageGeneratorProps['shape'];
type Generating = { shape: Shape; request: number; prompt: string | null; picture?: GeneratedPicture };
type PickedFile = { file: File; url: string; prompt: string | null };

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
  const Generator = useImageGenerator();
  const loadPrompt = useLoadCharacterImagePrompt();
  const [generators, setGenerators] = useState<Generating[]>([]);
  const generating = picked ? undefined : generators[0];
  const holdsGenerated = generators.length > 0 || typeof picked?.prompt === 'string';
  const requests = useRef(0);
  const generateAvatar = useRef<HTMLButtonElement>(null);
  const generateCover = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Shape | null>(null);
  const name = characterName(character.name);
  const hint = t`PNG, JPEG or WebP. Large images are scaled down.`;

  const pickAvatar = async (file: File) => {
    if (!acceptedImageTypes.includes(file.type)) {
      showImageError();
      return;
    }
    openSection({ file, url: `data:${file.type};base64,${await toBase64(file)}`, prompt: null });
  };

  const openSection = (next: PickedFile) => {
    setCrop(initialCrop);
    setPicked(next);
  };

  const addGenerator = (next: Omit<Generating, 'request'>, place: 'first' | 'last' = 'last') => {
    const request = ++requests.current;
    returnTo.current = next.shape;
    const added = { ...next, request };
    setGenerators((current) => (place === 'first' ? [added, ...current] : [...current, added]));
    return request;
  };

  const closeGenerator = () => setGenerators(([, ...waiting]) => waiting);

  const backToGenerator = ({ file, url, prompt }: PickedFile, place?: 'first') => {
    if (prompt !== null) {
      addGenerator({ shape: 'square', prompt, picture: { file, url } }, place);
    }
  };

  const leaveSection = (from: PickedFile) => {
    setPicked(null);
    backToGenerator(from, 'first');
  };

  const cutSection = async (from: PickedFile) => {
    setPicked(null);
    if (!(await avatar.select(from.file, { crop, maxEdge: maxAvatarEdge }))) {
      backToGenerator(from);
    }
  };

  useEffect(() => {
    if (!generating && !picked && returnTo.current) {
      (returnTo.current === 'square' ? generateAvatar : generateCover).current?.focus();
      returnTo.current = null;
    }
  }, [generating, picked]);

  const openGenerator = async (shape: Shape) => {
    const request = addGenerator({ shape, prompt: null });
    const prompt = await loadPrompt(character.id, shape).catch(() => '');
    setGenerators((current) => current.map((entry) => (entry.request === request ? { ...entry, prompt } : entry)));
  };

  const accept = async (shape: Shape, picture: GeneratedPicture, prompt: string) => {
    closeGenerator();
    if (shape === 'square') {
      openSection({ ...picture, prompt });
    } else if (!(await cover.select(picture.file))) {
      addGenerator({ shape, prompt, picture });
    }
  };

  const generateTitle = (shape: Shape) => (shape === 'square' ? t`Generate avatar` : t`Generate cover`);
  const generateButton = (shape: Shape) =>
    Generator && (
      <Button
        ref={shape === 'square' ? generateAvatar : generateCover}
        type="button"
        size={ControlSize.Small}
        variant={ButtonVariant.Secondary}
        iconStart={<Sparkles aria-hidden />}
        aria-label={generateTitle(shape)}
        disabled={shape === 'square' ? avatar.isBusy : cover.isBusy}
        onClick={() => void openGenerator(shape)}
      >
        {t`Generate`}
      </Button>
    );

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
      <DialogContent closeLabel={t`Close`} onInteractOutside={(event) => holdsGenerated && event.preventDefault()}>
        {generating && Generator ? (
          generating.prompt === null ? (
            <>
              <DialogHeader>
                <DialogTitle>{generateTitle(generating.shape)}</DialogTitle>
                <DialogDescription>{t`Pictures of ${name}.`}</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <Spinner label={t`Writing the prompt`} />
              </DialogBody>
              <DialogFooter>
                <Button type="button" variant={ButtonVariant.Ghost} onClick={closeGenerator}>
                  {t`Back`}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <Generator
              key={generating.request}
              shape={generating.shape}
              initialPrompt={generating.prompt}
              initialPicture={generating.picture}
              onAccept={(picture, prompt) => void accept(generating.shape, picture, prompt)}
              onClose={closeGenerator}
            />
          )
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{picked ? t`Choose the section` : t`Avatar and cover`}</DialogTitle>
              <DialogDescription>
                {picked
                  ? t`Drag the picture or use the sliders. The circle shows the avatar.`
                  : t`Pictures of ${name}.`}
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
                  <Button type="button" variant={ButtonVariant.Ghost} onClick={() => leaveSection(picked)}>
                    {t`Back`}
                  </Button>
                  <Button type="button" variant={ButtonVariant.Primary} onClick={() => void cutSection(picked)}>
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
                      action={generateButton('square')}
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
                      action={generateButton('wide')}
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
