import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LocaleProvider } from '../i18n/locale-provider';
import { PlatformProvider } from '../platform/platform-context';
import { createTestPlatform } from '../test/test-platform';
import { RollOutcomeText } from './roll-outcome-text';

const die = (value: number, kept: boolean) => ({ sides: 20, value, kept });

async function textOf(dice: ReturnType<typeof die>[]) {
  const { container } = render(
    <PlatformProvider platform={createTestPlatform()}>
      <LocaleProvider>
        <RollOutcomeText label="Net" text="2d20kl1+4" result={{ total: 11, dice }} />
      </LocaleProvider>
    </PlatformProvider>,
  );
  await screen.findByText('11');
  return container;
}

describe('RollOutcomeText', () => {
  it('adds only the dice that count and puts the others behind them', async () => {
    const container = await textOf([die(12, false), die(7, true)]);

    expect(container).toHaveTextContent('Net 2d20kl1+4: 11 · 7 (12), 12, does not count');
    expect(screen.getByText('(12)')).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps the order within the dice of a pool that count and those that do not', async () => {
    const container = await textOf([die(2, false), die(5, true), die(1, false), die(6, true)]);

    expect(container).toHaveTextContent('Net 2d20kl1+4: 11 · 5 + 6 (2), 2, does not count (1), 1, does not count');
  });
});
