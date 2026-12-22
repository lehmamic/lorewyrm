import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';

import { UnsavedInputProvider } from '../../app-steering/unsaved-input-context';
import { Providers } from '../../test/render-app';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';
import { SheetPlayProvider } from '../sheet-play';
import { NotesWidget } from './notes-widget';
import type { WidgetProps } from './widget-props';

function renderNotes() {
  const change = vi.fn();
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();

  const character = { systemId: 'x', values: {}, choices: {}, entries: [], play: { notes: 'Owes Vex' } };
  render(
    <Providers>
      <UnsavedInputProvider>
        {probe}
        <SheetPlayProvider value={{ isFrozen: false, change, changeWithUndo: vi.fn() }}>
          <NotesWidget {...({ character, label: 'Notes' } as unknown as WidgetProps)} />
        </SheetPlayProvider>
      </UnsavedInputProvider>
    </Providers>,
  );
  return { change, user: userEvent.setup(), hasUnsavedInput };
}

it.each(['Save', 'Cancel'])('announces changed notes until %s', async (button) => {
  const { user, hasUnsavedInput, change } = renderNotes();
  await user.click(await screen.findByRole('button', { name: 'Edit notes' }));
  expect(hasUnsavedInput()).toBe(false);

  replaceMarkdownEditorText(await screen.findByRole('textbox', { name: 'Notes' }), 'Owes Vex 20 gold');
  expect(hasUnsavedInput()).toBe(true);

  await user.click(screen.getByRole('button', { name: button }));
  expect(hasUnsavedInput()).toBe(false);
  expect(change).toHaveBeenCalledTimes(button === 'Save' ? 1 : 0);
});
