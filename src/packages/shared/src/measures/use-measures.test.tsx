import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { LocaleScope } from '../i18n/locale-scope';
import { type UserPreferences, UserPreferencesContext } from '../preferences/user-preferences-context';
import { Providers } from '../test/render-app';
import { MeasurementSystem } from './measurement-system';
import { useMeasures } from './use-measures';

function Probe({ source }: { source: string }) {
  return <p>{useMeasures().text(source)}</p>;
}

const preferring = (measurementSystem: MeasurementSystem) => ({ measurementSystem }) as UserPreferences;

describe('useMeasures', () => {
  it.each([
    [Locale.English, '9 m', '30 ft.'],
    [Locale.German, '5 Fuß', '1,5 Meter'],
  ])('follows the language without a choice: %s', async (locale, source, expected) => {
    render(
      <Providers locale={locale}>
        <Probe source={source} />
      </Providers>,
    );

    expect(await screen.findByText(expected)).toBeInTheDocument();
  });

  it('prefers the choice of the user, also inside another language', async () => {
    render(
      <Providers locale={Locale.English}>
        <UserPreferencesContext.Provider value={preferring(MeasurementSystem.Imperial)}>
          <LocaleScope locale={Locale.German}>
            <Probe source="9 m" />
          </LocaleScope>
        </UserPreferencesContext.Provider>
      </Providers>,
    );

    expect(await screen.findByText('30 Fuß')).toBeInTheDocument();
  });

  it('follows the language of a scope without a choice', async () => {
    render(
      <Providers locale={Locale.English}>
        <LocaleScope locale={Locale.German}>
          <Probe source="5 ft." />
        </LocaleScope>
      </Providers>,
    );

    expect(await screen.findByText('1,5 m')).toBeInTheDocument();
  });
});
