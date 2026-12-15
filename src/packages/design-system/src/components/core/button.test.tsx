import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Plus } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from './button';
import { ButtonVariant } from './button-variant';
import { IconButton } from './icon-button';

describe('Button', () => {
  it('renders a button of type button by default', () => {
    render(<Button>Save</Button>);

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button');
  });

  it('calls onClick', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is disabled and busy while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        Save
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Save' });
    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders its child element with asChild', () => {
    render(
      <Button asChild variant={ButtonVariant.Primary}>
        <a href="/campaigns">Campaigns</a>
      </Button>,
    );

    expect(screen.getByRole('link', { name: 'Campaigns' })).toHaveAttribute('href', '/campaigns');
  });

  it('keeps icons and the disabled state with asChild', async () => {
    const onClick = vi.fn();
    render(
      <Button asChild disabled iconStart={<Plus aria-hidden data-testid="icon" />} onClick={onClick}>
        <a href="/campaigns/new">New Campaign</a>
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'New Campaign' });
    await userEvent.click(link);

    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toContainElement(screen.getByTestId('icon'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <Button variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
          New Campaign
        </Button>
        <IconButton label="Add" icon={<Plus aria-hidden />} />
      </>,
    );

    await expectNoAxeViolations(container);
  });
});

describe('IconButton', () => {
  it('uses the label as accessible name', () => {
    render(<IconButton label="Close" icon={<Plus aria-hidden />} />);

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('shows the label as tooltip on focus', async () => {
    render(<IconButton label="Close" icon={<Plus aria-hidden />} />);

    await userEvent.tab();

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Close');
  });
});
