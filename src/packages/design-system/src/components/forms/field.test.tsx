import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Field } from './field';
import { useFieldControl } from './field-context';
import { Input } from './input';
import { Label } from './label';
import { RadioGroup, RadioGroupItem } from './radio-group';

function CustomControl() {
  const control = useFieldControl();
  return (
    <button type="button" {...control}>
      Custom
    </button>
  );
}

describe('Field', () => {
  it('labels its control and links description and error', () => {
    render(
      <Field label="Name" description="Shown to players" error="Name is required" required>
        <Input name="name" />
      </Field>,
    );

    const input = screen.getByRole('textbox', { name: 'Name' });

    expect(input).toHaveAccessibleDescription('Shown to players Name is required');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
  });

  it('puts the error into a polite live region', () => {
    render(
      <Field label="Name" error="Name is required">
        <Input />
      </Field>,
    );

    expect(screen.getByText('Name is required').closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  });

  it('passes the field context to custom controls', () => {
    render(
      <Field label="Picker" disabled>
        <CustomControl />
      </Field>,
    );

    expect(screen.getByRole('button', { name: 'Picker' })).toBeDisabled();
  });

  it('renders a standalone label with required mark', () => {
    render(<Label required>Title</Label>);

    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <Field label="Name" description="Shown to players" error="Name is required">
        <Input />
      </Field>,
    );

    await expectNoAxeViolations(container);
  });
});

describe('Field with group controls', () => {
  it('names a radio group with the field label', () => {
    render(
      <Field label="Rule System">
        <RadioGroup defaultValue="dnd">
          <RadioGroupItem value="dnd" label="D&D 2024" />
          <RadioGroupItem value="mausritter" label="Mausritter" />
        </RadioGroup>
      </Field>,
    );

    expect(screen.getByRole('radiogroup', { name: 'Rule System' })).toBeInTheDocument();
  });

  it('keeps the label connected when the control has its own id', () => {
    render(
      <Field label="Campaign Name">
        <Input id="own-id" />
      </Field>,
    );

    expect(screen.getByRole('textbox', { name: 'Campaign Name' })).toBeInTheDocument();
  });
});
