import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Expandable } from './expandable';

function renderWithHeight(scrollHeight: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
  return render(
    <Expandable moreLabel="Show more" lessLabel="Show less">
      <p>A long story.</p>
    </Expandable>,
  );
}

describe('Expandable', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens and closes a long text', async () => {
    const { container } = renderWithHeight(900);
    const button = screen.getByRole('button', { name: 'Show more' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await expectNoAxeViolations(container);

    await userEvent.click(button);
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument();
  });

  it('shows the preview until it is opened', async () => {
    render(
      <Expandable moreLabel="Show more" lessLabel="Show less" preview={<p>In short.</p>}>
        <p>A long story.</p>
      </Expandable>,
    );
    expect(screen.getByText('In short.')).toBeInTheDocument();
    expect(screen.queryByText('A long story.')).not.toBeInTheDocument();

    screen.getByRole('button', { name: 'Show more' }).focus();
    await userEvent.keyboard('{Enter}');

    expect(screen.getByText('A long story.')).toBeInTheDocument();
    expect(screen.queryByText('In short.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows no button for a text that fits', () => {
    renderWithHeight(120);

    expect(screen.getByText('A long story.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
