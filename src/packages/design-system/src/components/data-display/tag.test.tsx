import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tone } from '../core/tone';
import { Tag } from './tag';

describe('Tag', () => {
  it('renders without a remove button by default', () => {
    render(<Tag>Poisoned</Tag>);

    expect(screen.getByText('Poisoned')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('calls onRemove from a labelled button beside the label', async () => {
    const onRemove = vi.fn();
    const { container } = render(
      <Tag tone={Tone.Rule} onRemove={onRemove} removeLabel="Remove Poisoned">
        Poisoned
      </Tag>,
    );

    const button = screen.getByRole('button', { name: 'Remove Poisoned' });
    expect(button).not.toContainElement(screen.getByText('Poisoned'));

    await userEvent.click(button);
    expect(onRemove).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });
});
