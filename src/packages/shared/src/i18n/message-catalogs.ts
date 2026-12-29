/// <reference path="../types/po.d.ts" />
import type { Messages } from '@lingui/core';

import { messages as de } from '../locales/de.po';
import { messages as en } from '../locales/en.po';
import type { Locale } from './locale';

export type MessageCatalogs = Record<Locale, Messages>;

// Not loaded on demand: after a deployment an open page can no longer fetch the files of its release.
export const sharedCatalogs: MessageCatalogs = { de, en };
