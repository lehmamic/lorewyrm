import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { MutationError } from '../relay/failure';
import { failedPlugin } from '../test/failed-answers';
import { Providers } from '../test/render-app';
import { useErrorMessage } from './use-error-message';

const aborted = new MutationError({ kind: 'rulePlugin', plugin: failedPlugin }, 'detail');
const refused = new MutationError({ kind: 'refused', message: 'Choose a background.' }, 'detail');

async function messagesIn(locale: Locale, loaded: string) {
  const { result } = renderHook(useErrorMessage, {
    wrapper: ({ children }: { children: ReactNode }) => <Providers locale={locale}>{children}</Providers>,
  });
  await waitFor(() => expect(result.current(new Error('boom'))).toBe(loaded));
  return result;
}

describe('useErrorMessage', () => {
  it('says in English which plugin stopped, what is kept and that the input is fine', async () => {
    const result = await messagesIn(Locale.English, 'Something went wrong. Check your connection and try again.');

    expect(result.current(aborted)).toBe(
      'The rule plugin Reed Rules 1.2.0 could not finish the check. This is not because of your input.',
    );
    expect(result.current(aborted, { kept: 'Your draft is kept.' })).toContain('your input. Your draft is kept.');
    expect(result.current(refused)).toBe('Choose a background.');
  });

  it('says the same in German', async () => {
    const result = await messagesIn(
      Locale.German,
      'Etwas ist schiefgelaufen. Prüfe deine Verbindung und versuche es noch einmal.',
    );

    expect(result.current(aborted)).toBe(
      'Das Regel-Plugin Schilfregeln 1.2.0 konnte die Prüfung nicht abschliessen. Es liegt nicht an deinen Eingaben.',
    );
  });
});
