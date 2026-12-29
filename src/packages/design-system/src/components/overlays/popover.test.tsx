import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from './hover-card';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from './popover';

function PopoverExample() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button>Filters</Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Filters">
        <label>
          Level
          <input name="level" autoComplete="off" />
        </label>
        <PopoverClose asChild>
          <Button>Apply</Button>
        </PopoverClose>
      </PopoverContent>
    </Popover>
  );
}

describe('Popover', () => {
  it('opens and moves focus into the content', async () => {
    render(<PopoverExample />);
    const trigger = screen.getByRole('button', { name: 'Filters' });

    await userEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByRole('dialog', { name: 'Filters' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Level' })).toHaveFocus();
  });

  it('closes on Escape and returns focus', async () => {
    render(<PopoverExample />);
    const trigger = screen.getByRole('button', { name: 'Filters' });

    await userEvent.click(trigger);
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('closes with PopoverClose', async () => {
    render(<PopoverExample />);

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('has no axe violations when open', async () => {
    render(<PopoverExample />);

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await screen.findByRole('dialog');

    await expectNoAxeViolations(document.body);
  });
});

describe('HoverCard', () => {
  it('shows the preview on keyboard focus of the trigger', async () => {
    render(
      <HoverCard openDelay={0}>
        <HoverCardTrigger href="/compendium/bandit">Bandit</HoverCardTrigger>
        <HoverCardContent>Medium humanoid, CR 1/8</HoverCardContent>
      </HoverCard>,
    );

    await userEvent.tab();

    expect(await screen.findByText('Medium humanoid, CR 1/8')).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });

  it.each([
    ['a link', <HoverCardTrigger href="/compendium/bandit">Bandit</HoverCardTrigger>],
    [
      'its child',
      <HoverCardTrigger asChild>
        <button type="button">Bandit</button>
      </HoverCardTrigger>,
    ],
  ])(
    'opens with %s as trigger only when the pointer moves, not when the trigger appears under it',
    async (_, trigger) => {
      render(
        <HoverCard openDelay={20} closeDelay={20}>
          {trigger}
          <HoverCardContent>Medium humanoid, CR 1/8</HoverCardContent>
        </HoverCard>,
      );
      const element = screen.getByText('Bandit');

      fireEvent.pointerEnter(element, { pointerType: 'mouse' });
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(screen.queryByText('Medium humanoid, CR 1/8')).not.toBeInTheDocument();

      fireEvent.pointerMove(element, { pointerType: 'mouse' });
      expect(await screen.findByText('Medium humanoid, CR 1/8')).toBeInTheDocument();

      await userEvent.unhover(element);
      await waitFor(() => expect(screen.queryByText('Medium humanoid, CR 1/8')).not.toBeInTheDocument());

      await userEvent.hover(element);
      expect(await screen.findByText('Medium humanoid, CR 1/8')).toBeInTheDocument();
    },
  );

  it.each([
    ['focused while the pointer is over it', ['pointerMove', 'focus']],
    ['pointed at while it has the focus', ['focus', 'pointerMove']],
  ] as const)('stays closed when the trigger was %s and is left at once', async (_, starts) => {
    render(
      <HoverCard openDelay={20} closeDelay={0}>
        <HoverCardTrigger href="/compendium/bandit">Bandit</HoverCardTrigger>
        <HoverCardContent>Medium humanoid, CR 1/8</HoverCardContent>
      </HoverCard>,
    );
    const element = screen.getByText('Bandit');

    starts.forEach((start) => fireEvent[start](element, { pointerType: 'mouse' }));
    fireEvent.pointerLeave(element, { pointerType: 'mouse' });
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

    expect(screen.queryByText('Medium humanoid, CR 1/8')).not.toBeInTheDocument();
  });

  it('stays open on a focus that its owner ignores', async () => {
    render(
      <HoverCard openDelay={0} closeDelay={0}>
        <HoverCardTrigger href="/compendium/bandit" onFocus={(event) => event.preventDefault()}>
          Bandit
        </HoverCardTrigger>
        <HoverCardContent>Medium humanoid, CR 1/8</HoverCardContent>
      </HoverCard>,
    );
    const element = screen.getByText('Bandit');
    fireEvent.pointerMove(element, { pointerType: 'mouse' });
    await screen.findByText('Medium humanoid, CR 1/8');

    fireEvent.focus(element);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByText('Medium humanoid, CR 1/8')).toBeInTheDocument();
  });

  it('does not open for a finger', async () => {
    render(
      <HoverCard openDelay={0}>
        <HoverCardTrigger href="/compendium/bandit">Bandit</HoverCardTrigger>
        <HoverCardContent>Medium humanoid, CR 1/8</HoverCardContent>
      </HoverCard>,
    );
    const element = screen.getByText('Bandit');

    fireEvent.pointerEnter(element, { pointerType: 'touch' });
    fireEvent.pointerMove(element, { pointerType: 'touch' });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.queryByText('Medium humanoid, CR 1/8')).not.toBeInTheDocument();
  });
});
