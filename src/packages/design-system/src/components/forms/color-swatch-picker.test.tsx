import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { CoverColor } from '../data-display/cover-color';
import { TooltipProvider } from '../overlays/tooltip';
import { ColorSwatchPicker } from './color-swatch-picker';

const options = [
  { value: CoverColor.Teal, label: 'Teal' },
  { value: CoverColor.Rose, label: 'Rose' },
];

function renderPicker(onValueChange = vi.fn()) {
  render(
    <TooltipProvider>
      <ColorSwatchPicker aria-label="Colour" value={CoverColor.Teal} options={options} onValueChange={onValueChange} />
    </TooltipProvider>,
  );
  return onValueChange;
}

describe('ColorSwatchPicker', () => {
  it('marks the selected colour and picks another one', async () => {
    const onValueChange = renderPicker();

    expect(screen.getByRole('radio', { name: 'Teal' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Rose' }));

    expect(onValueChange).toHaveBeenCalledWith('rose');
  });

  it('moves between colours with the arrow keys', async () => {
    const onValueChange = renderPicker();

    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Rose' })).toHaveFocus();

    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenCalledWith('rose');
  });

  it('has no axe violations', async () => {
    renderPicker();

    await expectNoAxeViolations(document.body);
  });
});
