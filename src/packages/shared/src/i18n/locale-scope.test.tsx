import { useLingui } from '@lingui/react/macro';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Providers } from '../test/render-app';
import { Locale } from './locale';
import { useLocale } from './locale-provider';
import { LocaleScope } from './locale-scope';

function Probe({ label }: { label: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();

  return <p>{`${label} ${locale} ${t`Compendium`} ${t`Campaigns`}`}</p>;
}

describe('LocaleScope', () => {
  it('translates only its content and leaves the language of the app alone', async () => {
    const stored = { ...localStorage };
    render(
      <Providers locale={Locale.English}>
        <Probe label="app" />
        <LocaleScope locale={Locale.German} fallback="loading">
          <Probe label="print" />
        </LocaleScope>
      </Providers>,
    );

    const printed = await screen.findByText(/^print de Kompendium Kampagnen/);
    expect(printed.closest('[lang]')).toHaveAttribute('lang', 'de');
    expect(screen.getByText('app en Compendium Campaigns')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect({ ...localStorage }).toEqual(stored);
  });
});
