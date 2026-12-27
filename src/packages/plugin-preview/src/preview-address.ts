import { optionalParameter, type UrlSchema } from '@lorewyrm/shared/character-sheet';

import type { PreviewAddressParameters, PreviewNewCharacter, PreviewPictureValue } from './protocol';

const names: PreviewAddressParameters = {
  character: 'character',
  tab: 'tab',
  actions: 'actions',
  entries: 'entries',
  language: 'language',
  workflow: 'workflow',
  step: 'step',
  picture: 'picture',
};

export const pictureValue: PreviewPictureValue = '1';
export const newCharacterId: PreviewNewCharacter = '_new';

export type PreviewAddress = Record<keyof PreviewAddressParameters, string | null>;

export const previewSchema: UrlSchema<PreviewAddress> = {
  character: optionalParameter(names.character),
  tab: optionalParameter(names.tab),
  actions: optionalParameter(names.actions),
  entries: optionalParameter(names.entries),
  language: optionalParameter(names.language),
  workflow: optionalParameter(names.workflow),
  step: optionalParameter(names.step),
  picture: optionalParameter(names.picture),
};
