import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { expect, it, vi } from 'vitest';

import { replaceMarkdownEditorText } from '@dm-tool/design-system/testing';

import { type UnsavedInput, UnsavedInputProvider, useUnsavedInput } from '../../app-steering/unsaved-input-context';
import { Providers } from '../../test/render-app';
import { SheetPlayProvider } from '../sheet-play';
import { NotesWidget } from './notes-widget';
import type { WidgetProps } from './widget-props';

function renderNotes() {
  const change = vi.fn();
  let unsavedInput!: UnsavedInput | null;

  function Probe() {
    const current = useUnsavedInput();
    useEffect(() => {
      unsavedInput = current;
    }, [current]);
    return null;
  }

  const character = { systemId: 'x', values: {}, choices: {}, entries: [], play: { notes: 'Owes Vex' } };
  render(
    <Providers>
      <UnsavedInputProvider>
        <Probe />
        <SheetPlayProvider value={{ isFrozen: false, change, changeWithUndo: vi.fn() }}>
          <NotesWidget {...({ character, label: 'Notes' } as unknown as WidgetProps)} />
        </SheetPlayProvider>
      </UnsavedInputProvider>
    </Providers>,
  );
  return { change, user: userEvent.setup(), hasUnsavedInput: () => unsavedInput?.exists() };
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
