import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Mail } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Input } from './input';
import { SearchInput } from './search-input';
import { Textarea } from './textarea';

describe('Input', () => {
  it('accepts typing and passes native props', async () => {
    const onChange = vi.fn();
    render(<Input aria-label="Email" type="email" name="email" autoComplete="email" onChange={onChange} />);

    const input = screen.getByRole('textbox', { name: 'Email' });
    await userEvent.type(input, 'a@b.c');

    expect(input).toHaveValue('a@b.c');
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(onChange).toHaveBeenCalledTimes(5);
  });

  it('renders adornments around the input', () => {
    render(<Input aria-label="Email" iconStart={<Mail />} invalid />);

    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <Input aria-label="Plain" />
        <Input aria-label="With icon" iconStart={<Mail aria-hidden />} />
        <Textarea aria-label="Notes" autoResize />
        <SearchInput aria-label="Search" clearLabel="Clear search" defaultValue="Goblin" />
      </>,
    );

    await expectNoAxeViolations(container);
  });
});

describe('Textarea', () => {
  it('uses minRows as rows', () => {
    render(<Textarea aria-label="Notes" minRows={5} />);

    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAttribute('rows', '5');
  });
});

describe('SearchInput', () => {
  it('clears the value and refocuses the input', async () => {
    const onValueChange = vi.fn();
    render(<SearchInput aria-label="Search" clearLabel="Clear search" onValueChange={onValueChange} />);

    const input = screen.getByRole('searchbox', { name: 'Search' });
    await userEvent.type(input, 'orc');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith('');
  });

  it('hides the clear button without a label', async () => {
    render(<SearchInput aria-label="Search" defaultValue="orc" />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
