import { render, screen, waitFor } from '@testing-library/react';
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

  describe('with a number of lines', () => {
    function renderLines(scrollHeight: number, text = 'A long note.') {
      const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(40);
      const view = (content: string) => (
        <Expandable
          lines={2}
          moreLabel="More"
          lessLabel="Less"
          moreName="More notes on Rope"
          lessName="Less notes on Rope"
        >
          <span>{content}</span> <a href="#first">First</a> <a href="#later">Later</a>
        </Expandable>
      );
      const result = render(view(text));
      return { ...result, height, show: (content: string) => result.rerender(view(content)) };
    }

    it('names its button and opens and closes', async () => {
      const { container } = renderLines(100);

      await userEvent.click(screen.getByRole('button', { name: 'More notes on Rope' }));
      expect(screen.getByRole('button', { name: 'Less notes on Rope' })).toHaveTextContent('Less');

      await userEvent.click(screen.getByRole('button', { name: 'Less notes on Rope' }));
      expect(screen.getByRole('button', { name: 'More notes on Rope' })).toHaveAttribute('aria-expanded', 'false');
      await expectNoAxeViolations(container);
    });

    it('notices a text that changes and no longer fits', async () => {
      const { height, show } = renderLines(40, 'Short.');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();

      height.mockReturnValue(100);
      show('Much longer now.');

      expect(await screen.findByRole('button', { name: 'More notes on Rope' })).toBeInTheDocument();
    });

    it('opens when the keyboard reaches a link in it, which the ellipsis can hide', async () => {
      renderLines(100);

      await userEvent.tab();

      expect(screen.getByRole('link', { name: 'First' })).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Less notes on Rope' })).toBeInTheDocument();
    });

    it('stays closed when a link is clicked', async () => {
      renderLines(100);
      const link = screen.getByRole('link', { name: 'First' });
      const matches = link.matches.bind(link);
      vi.spyOn(link, 'matches').mockImplementation((selector) => selector !== ':focus-visible' && matches(selector));

      await userEvent.click(link);

      expect(link).toHaveFocus();
      expect(screen.getByRole('button', { name: 'More notes on Rope' })).toBeInTheDocument();
    });

    it('takes the button away when an opened text fits', async () => {
      const { height, show } = renderLines(100);
      await userEvent.click(screen.getByRole('button', { name: 'More notes on Rope' }));

      height.mockReturnValue(40);
      show('Short.');

      await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument());
    });
  });

  it('shows no button for a text that fits', () => {
    renderWithHeight(120);

    expect(screen.getByText('A long story.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
