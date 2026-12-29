import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { HoverCard, HoverCardTrigger } from '@lorewyrm/design-system';

import { trackTimers } from './leftover-timers';

const originalSetTimeout = globalThis.setTimeout;

afterEach(() => {
  vi.useRealTimers();
  globalThis.setTimeout = originalSetTimeout;
});

it('clears the timer that a hover card forgets on leave and blur', () => {
  vi.useFakeTimers();
  const timers = trackTimers();
  const { unmount } = render(
    <HoverCard defaultOpen>
      <HoverCardTrigger href="#">Ember Dart</HoverCardTrigger>
    </HoverCard>,
  );
  fireEvent.pointerLeave(screen.getByText('Ember Dart'));
  fireEvent.blur(screen.getByText('Ember Dart'));
  unmount();
  expect(vi.getTimerCount()).toBeGreaterThan(0);

  timers.clearLeftover();

  expect(vi.getTimerCount()).toBe(0);
});
