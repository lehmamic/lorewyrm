import { screen, waitFor, within } from '@testing-library/react';
import { expect } from 'vitest';

// A new toast ignores the pointer until its region has counted it, one effect after it appears.
export async function findUndoButton(toast?: HTMLElement): Promise<HTMLElement> {
  const undo = await (toast ? within(toast) : screen).findByRole('button', { name: 'Undo' });
  await waitFor(() => expect(getComputedStyle(undo).pointerEvents).not.toBe('none'));

  return undo;
}
