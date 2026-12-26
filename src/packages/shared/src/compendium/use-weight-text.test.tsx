import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { useWeightText } from './use-weight-text';

function Probe({ label, amount }: { label: string; amount: number }) {
  return <p>{useWeightText()({ label, amount })}</p>;
}

describe('useWeightText', () => {
  it.each([
    [Locale.English, 'Weight (lb.)', 8, '8 lb.'],
    [Locale.English, 'Weight (lb.)', 0.1 * 3, '0.3 lb.'],
    [Locale.English, 'Weight (lb.)', 1.125, '1.13 lb.'],
    [Locale.English, 'Weight (lb.)', 3_000_000, '3,000,000 lb.'],
    [Locale.German, 'Gewicht (lb.)', 3, '1,5 kg'],
    [Locale.German, 'Gewicht (lb.)', 0.25, '125 g'],
    [Locale.German, 'Gewicht (lb.)', 3_000_000, '1.500.000 kg'],
    [Locale.German, 'Gewicht (kg)', 0.5, '0,5 kg'],
    [Locale.English, 'Weight', 4, '4'],
  ])('writes the unit at the value in %s: %s %s', async (locale, label, amount, expected) => {
    render(
      <Providers locale={locale}>
        <Probe label={label} amount={amount} />
      </Providers>,
    );

    expect(await screen.findByRole('paragraph')).toHaveTextContent(expected);
  });
});
