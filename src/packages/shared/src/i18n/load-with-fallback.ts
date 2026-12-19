import type { Messages } from '@lingui/core';

import type { LoadMessages } from './load-messages';
import { Locale } from './locale';

export async function loadWithFallback(load: LoadMessages, locale: Locale): Promise<Messages> {
  try {
    return await load(locale);
  } catch (error) {
    console.error(`Could not load the messages for ${locale}`, error);
  }

  if (locale === Locale.English) {
    return {};
  }

  try {
    return await load(Locale.English);
  } catch (error) {
    console.error(`Could not load the messages for ${Locale.English}`, error);
    return {};
  }
}
