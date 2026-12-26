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

  it('has a second button beside the label that removes it', async () => {
    const onClick = vi.fn();
    const onRemove = vi.fn();
    const { container } = render(
      <StatusMark
        icon={<Moon aria-hidden />}
        actionLabel="Details of Drowsy"
        onClick={onClick}
        removeLabel="Remove Drowsy"
        onRemove={onRemove}
      >
        Drowsy
      </StatusMark>,
    );
    const details = screen.getByRole('button', { name: 'Details of Drowsy' });
    const remove = screen.getByRole('button', { name: 'Remove Drowsy' });

    await userEvent.click(remove);

    expect(onRemove).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    expect(details).not.toContainElement(remove);
    await userEvent.tab({ shift: true });
    expect(details).toHaveFocus();
    await expectNoAxeViolations(container);
  });

  it('can be removed when the label opens nothing', async () => {
    const onRemove = vi.fn();
    render(
      <StatusMark icon={<Moon aria-hidden />} removeLabel="Remove Drowsy" onRemove={onRemove}>
        Drowsy
      </StatusMark>,
    );

    await userEvent.click(screen.getByRole('button'));

    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('is only text when there is nothing to open', async () => {
    const { container } = render(<StatusMark icon={<Moon aria-hidden />}>Drowsy</StatusMark>);

    expect(screen.getByText('Drowsy')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
