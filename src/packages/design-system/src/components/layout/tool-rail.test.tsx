import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookOpen, Info } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ToolRail, ToolRailButton } from './tool-rail';

describe('ToolRail', () => {
  it('names the shortcut in the tooltip', async () => {
    render(
      <ToolRail label="Tools">
        <ToolRailButton label="Notes" icon={<BookOpen aria-hidden />} shortcut="Ctrl J" />
      </ToolRail>,
    );

    await userEvent.tab();

    expect(await screen.findByRole('tooltip')).toHaveTextContent('NotesCtrl J');
  });

  it('shows the open tool and reports a click', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <ToolRail label="Tools">
        <ToolRailButton label="Compendium" icon={<BookOpen aria-hidden />} active aria-expanded />
        <ToolRailButton label="Details" icon={<Info aria-hidden />} aria-expanded={false} onClick={onClick} />
      </ToolRail>,
    );

    expect(screen.getByRole('navigation', { name: 'Tools' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Compendium' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Details' }));

    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });
});
