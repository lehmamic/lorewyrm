import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu';

function Example({ onSettings, onLogout }: { onSettings: () => void; onLogout: () => void }) {
  const [compact, setCompact] = useState(false);
  const [language, setLanguage] = useState('en');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>Account</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Signed In</DropdownMenuLabel>
        <DropdownMenuItem icon={<Settings aria-hidden />} shortcut="⌘ ," onSelect={onSettings}>
          Settings
        </DropdownMenuItem>
        <DropdownMenuCheckboxItem checked={compact} onCheckedChange={setCompact}>
          Compact Mode
        </DropdownMenuCheckboxItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Language</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={language} onValueChange={setLanguage}>
              <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="de">Deutsch</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive icon={<LogOut aria-hidden />} onSelect={onLogout}>
          Log Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

describe('DropdownMenu', () => {
  it('opens with the keyboard and focuses the first item', async () => {
    render(<Example onSettings={vi.fn()} onLogout={vi.fn()} />);

    screen.getByRole('button', { name: 'Account' }).focus();
    await userEvent.keyboard('{Enter}');

    expect(await screen.findByRole('menu')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Settings/ })).toHaveFocus());
  });

  it('moves with the arrow keys and selects with Enter', async () => {
    const onLogout = vi.fn();
    render(<Example onSettings={vi.fn()} onLogout={onLogout} />);

    screen.getByRole('button', { name: 'Account' }).focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Settings/ })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');

    expect(screen.getByRole('menuitemcheckbox', { name: 'Compact Mode' })).toHaveFocus();

    await userEvent.keyboard('{End}');

    expect(screen.getByRole('menuitem', { name: 'Log Out' })).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    expect(onLogout).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Account' })).toHaveFocus();
  });

  it('toggles a checkbox item', async () => {
    render(<Example onSettings={vi.fn()} onLogout={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Compact Mode' }));
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));

    expect(await screen.findByRole('menuitemcheckbox', { name: 'Compact Mode' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('opens a submenu with ArrowRight', async () => {
    render(<Example onSettings={vi.fn()} onLogout={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    screen.getByRole('menuitem', { name: 'Language' }).focus();
    await userEvent.keyboard('{ArrowRight}');

    expect(await screen.findByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  });

  it('closes on Escape', async () => {
    render(<Example onSettings={vi.fn()} onLogout={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'Account' });

    await userEvent.click(trigger);
    await screen.findByRole('menu');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('has no axe violations when open', async () => {
    render(<Example onSettings={vi.fn()} onLogout={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    await screen.findByRole('menu');

    await expectNoAxeViolations(document.body);
  });
});
