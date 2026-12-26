import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { RollDescription } from '@lorewyrm/plugin-api';

import { Providers } from '../test/render-app';
import { DescribedRoll } from './described-roll';

const roll: RollDescription = { id: 'wit', type: 'check', modifier: -2, dice: '1d20-2', text: '1d20-2' };

const renderRoll = (described: RollDescription) =>
  render(
    <Providers>
      <DescribedRoll roll={described} label="Wit check" shown="−2" fallback={<span>plain</span>} />
    </Providers>,
  );

describe('DescribedRoll', () => {
  it('rolls with the keyboard and subtracts a negative bonus', async () => {
    const user = userEvent.setup();
    vi.spyOn(crypto, 'getRandomValues').mockImplementationOnce((buffer) => {
      (buffer as Uint32Array)[0] = 10;
      return buffer;
    });
    const { container } = renderRoll(roll);
    const button = await screen.findByRole('button', { name: 'Roll Wit check: 1d20-2' });
    await expectNoAxeViolations(container);

    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('region', { name: /Notifications/ })).toHaveTextContent('Wit check 1d20-2: 9 · 11');
  });

  it.each<[string, Partial<RollDescription>]>([
    [
      'an impossible roll',
      { circumstance: { tone: 'impossible', label: 'Cannot be made', short: 'X', reason: 'Bound' } },
    ],
    ['a type the app does not roll', { type: 'roll-under' }],
    ['a roll without dice', { dice: undefined }],
  ])('shows the fallback for %s', async (_, part) => {
    renderRoll({ ...roll, ...part });

    expect(await screen.findByText('plain')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Roll/ })).not.toBeInTheDocument();
  });
});
