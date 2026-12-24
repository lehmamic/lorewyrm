import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tone } from '../core/tone';
import { HintMark } from './hint-mark';

const name = 'Disadvantage: No training with the armor';

function renderMark() {
  return render(<HintMark short="D" label="Disadvantage" reason="No training with the armor" tone={Tone.Warning} />);
}

describe('HintMark', () => {
  it('shows the short form and is named by the label with the reason', async () => {
    const { container } = renderMark();

    expect(screen.getByRole('button', { name })).toHaveTextContent('D');
    await expectNoAxeViolations(container);
  });

  it('shows the reason on demand with the keyboard and closes again', async () => {
    const user = userEvent.setup();
    renderMark();

    await user.tab();
    await user.keyboard('{Enter}');
    const panel = await screen.findByRole('dialog', { name: 'Disadvantage' });
    expect(panel).toHaveTextContent('No training with the armor');
    await expectNoAxeViolations(panel);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name })).toHaveFocus();
  });

  it('opens with a click or a tap', async () => {
    const user = userEvent.setup();
    renderMark();

    await user.click(screen.getByRole('button', { name }));
    expect(await screen.findByRole('dialog', { name: 'Disadvantage' })).toBeInTheDocument();
  });
});
