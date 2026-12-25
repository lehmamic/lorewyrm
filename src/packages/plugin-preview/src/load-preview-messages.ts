import type { LoadMessages } from '@lorewyrm/shared/character-sheet';

export const loadPreviewMessages: LoadMessages = async (locale) => {
  const catalog = await import(`./locales/${locale}.po`);
  return catalog.messages;
};
