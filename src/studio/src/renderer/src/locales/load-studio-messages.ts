/// <reference path="../../../../../packages/shared/src/types/po.d.ts" />
import type { LoadMessages } from '@lorewyrm/shared';

export const loadStudioMessages: LoadMessages = async (locale) => {
  const catalog = await import(`./${locale}.po`);
  return catalog.messages;
};
