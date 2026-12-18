import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Field } from './field';
import { TagInput, type TagInputProps } from './tag-input';

type ExampleProps = Partial<TagInputProps> & { initial?: string[]; onSubmit?: () => void };

function Example({ initial = [], onSubmit, onChange, ...props }: ExampleProps) {
  const [value, setValue] = useState<string[]>(initial);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <Field label="Aliases" description="Other names">
        <TagInput
          value={value}
          onChange={(next) => {
            setValue(next);
            onChange?.(next);
          }}
          removeLabel={(tag) => `Remove ${tag}`}
          {...props}
        />
      </Field>
    </form>
  );
}

describe('TagInput', () => {
  it('adds a tag with Enter, a comma and on blur without submitting the form', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    render(<Example onChange={onChange} onSubmit={onSubmit} />);

    await user.type(screen.getByRole('textbox', { name: 'Aliases' }), ' Adri {Enter}Captain,Vex');
    await user.tab();

    expect(onChange).toHaveBeenLastCalledWith(['Adri', 'Captain', 'Vex']);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('ignores empty and repeated tags', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Example initial={['Adri']} onChange={onChange} />);

    await user.type(screen.getByRole('textbox'), 'Adri{Enter}  ');
    await user.tab();

    expect(onChange).not.toHaveBeenCalled();
  });

  it('removes a tag with its button and with Backspace, and keeps the focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Example initial={['One', 'Two', 'Three']} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Remove One' }));
    expect(onChange).toHaveBeenLastCalledWith(['Two', 'Three']);
    expect(screen.getByRole('textbox')).toHaveFocus();

    await user.keyboard('{Backspace}');
    expect(onChange).toHaveBeenLastCalledWith(['Two']);
  });

  it('takes no more than the maximum', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Example initial={['One', 'Two']} maxCount={2} onChange={onChange} />);

    await user.type(screen.getByRole('textbox'), 'Three{Enter}');

    expect(onChange).not.toHaveBeenCalled();
  });

  it('cannot be changed when disabled', () => {
    render(<Example initial={['One']} disabled />);

    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Remove One' })).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example initial={['One', 'Two']} />);

    expect(screen.getByRole('textbox', { name: 'Aliases' })).toHaveAccessibleDescription('Other names');
    await expectNoAxeViolations(container);
  });
});
