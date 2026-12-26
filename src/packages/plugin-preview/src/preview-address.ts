import { optionalParameter, type UrlSchema } from '@lorewyrm/shared/character-sheet';

import type { PreviewAddressParameters, PreviewPictureValue } from './protocol';

const names: PreviewAddressParameters = {
  character: 'character',
  tab: 'tab',
  actions: 'actions',
  entries: 'entries',
  language: 'language',
  picture: 'picture',
};

export const pictureValue: PreviewPictureValue = '1';

export type PreviewAddress = Record<keyof PreviewAddressParameters, string | null>;

export const previewSchema: UrlSchema<PreviewAddress> = {
  character: optionalParameter(names.character),
  tab: optionalParameter(names.tab),
  actions: optionalParameter(names.actions),
  entries: optionalParameter(names.entries),
  language: optionalParameter(names.language),
  picture: optionalParameter(names.picture),
};
