import { useLingui } from '@lingui/react/macro';
import { Image } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button, toast, Tone } from '@lorewyrm/design-system';

import type { characterImagesDialog_character$key } from './__generated__/characterImagesDialog_character.graphql';
import { CharacterImagesDialog } from './character-images-dialog';

type DraftPicturesProps = {
  character: characterImagesDialog_character$key;
  save: () => Promise<boolean>;
};

export function DraftPictures({ character, save }: DraftPicturesProps) {
  const { t } = useLingui();
  const [isOpen, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !isOpen) {
      button.current?.focus();
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  // The dialog changes the character itself, so the draft is written before.
  const open = async () => {
    if (await save()) {
      setOpen(true);
    } else {
      toast({ title: t`The last changes are not saved yet. Try again.`, tone: Tone.Danger });
    }
  };

  return (
    <>
      <Button ref={button} iconStart={<Image aria-hidden />} onClick={() => void open()}>
        {t`Choose avatar and cover`}
      </Button>
      {isOpen && <CharacterImagesDialog character={character} hidesName onClose={() => setOpen(false)} />}
    </>
  );
}
