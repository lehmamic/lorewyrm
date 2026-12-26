import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pencil, Shield } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { IconButton } from '../core/icon-button';
import { Stat } from './stat';

describe('Stat', () => {
  it('renders label, value and hint', async () => {
    const { container } = render(<Stat icon={<Shield aria-hidden />} label="Armor Class" value={17} hint="Plate" />);

    expect(screen.getByText('Armor Class')).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
    expect(screen.getByText('Plate')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('keeps the action one button with its own name', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Stat
        label="Armor Class"
        value={17}
        action={
          <IconButton label="Change Armor Class" tooltip={false} icon={<Pencil aria-hidden />} onClick={onClick} />
        }
      />,
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Change Armor Class' }));

    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('keeps a button in value and hint apart from the action', async () => {
    const onRoll = vi.fn();
    const onMark = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <Stat
        label="Initiative"
        value={<Button onClick={onRoll}>+12</Button>}
        hint={<Button onClick={onMark}>Advantage</Button>}
        action={
          <IconButton label="Change Initiative" tooltip={false} icon={<Pencil aria-hidden />} onClick={onChange} />
        }
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '+12' }));
    await userEvent.click(screen.getByRole('button', { name: 'Advantage' }));

    expect(onRoll).toHaveBeenCalledOnce();
    expect(onMark).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });
});
