import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Moon } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { StatusMark } from './status-mark';

describe('StatusMark', () => {
  it('is a button with its own name when it opens something', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <StatusMark icon={<Moon aria-hidden />} actionLabel="Details of Drowsy" onClick={onClick}>
        Drowsy
      </StatusMark>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Details of Drowsy' }));

    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('is only text when there is nothing to open', async () => {
    const { container } = render(<StatusMark icon={<Moon aria-hidden />}>Drowsy</StatusMark>);

    expect(screen.getByText('Drowsy')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
