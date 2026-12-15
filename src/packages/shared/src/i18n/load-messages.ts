/// <reference path="../types/po.d.ts" />
import type { Messages } from '@lingui/core';

import type { Locale } from './locale';

export type LoadMessages = (locale: Locale) => Promise<Messages>;

export const loadSharedMessages: LoadMessages = async (locale) => {
  const catalog = await import(`../locales/${locale}.po`);
  return catalog.messages;
};
