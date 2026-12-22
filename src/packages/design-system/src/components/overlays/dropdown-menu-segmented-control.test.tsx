import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { DropdownMenuRadioIndicator } from './dropdown-menu-radio-indicator';
import { DropdownMenuSegmentedControl } from './dropdown-menu-segmented-control';

const options = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

function Example({ onChange = vi.fn() }: { onChange?: (value: string) => void }) {
  const [theme, setTheme] = useState('dark');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>Account</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Settings</DropdownMenuItem>
        <DropdownMenuSegmentedControl
          aria-label="Theme"
          options={options}
          value={theme}
          onValueChange={(value) => {
            setTheme(value);
            onChange(value);
          }}
        />
        <DropdownMenuItem>Log Out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const segment = (name: string) => screen.getByRole('menuitemradio', { name });

async function open() {
  await userEvent.click(screen.getByRole('button', { name: 'Account' }));
  await screen.findByRole('menu');
}

describe('DropdownMenuSegmentedControl', () => {
  it('selects a segment and keeps the menu open', async () => {
    const onChange = vi.fn();
    render(<Example onChange={onChange} />);
    await open();

    await userEvent.click(segment('Light'));
    await userEvent.click(segment('Light'));

    expect(segment('Light')).toHaveAttribute('aria-checked', 'true');
    expect(segment('Dark')).toHaveAttribute('aria-checked', 'false');
    expect(onChange.mock.calls).toEqual([['light']]);
  });

  it('moves with the arrow keys and selects with Enter', async () => {
    render(<Example />);
    screen.getByRole('button', { name: 'Account' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveFocus());

    await userEvent.keyboard('{ArrowDown}');
    expect(segment('Dark')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(segment('System')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');

    expect(segment('Light')).toHaveFocus();
    expect(segment('Light')).toHaveAttribute('aria-checked', 'true');

    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Log Out' })).toHaveFocus();
  });

  it('has no axe violations', async () => {
    render(<Example />);
    await open();

    await expectNoAxeViolations(document.body);
  });
});

describe('DropdownMenuRadioItem', () => {
  it('shows a check mark at the active item', async () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Language</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="de">
            {['de', 'en'].map((value) => (
              <DropdownMenuRadioItem key={value} value={value} indicator={DropdownMenuRadioIndicator.Check}>
                {value}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect((await screen.findByRole('menuitemradio', { name: 'de' })).querySelector('svg')).not.toBeNull();
    expect(segment('en').querySelector('svg')).toBeNull();
    await expectNoAxeViolations(document.body);
  });
});
