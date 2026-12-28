import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';

import { UnsavedInputProvider } from '../../app-steering/unsaved-input-context';
import { useTextDrafts } from '../../details/use-text-drafts';
import { PluginDisplay } from '../../plugin-display/plugin-display';
import { Providers } from '../../test/render-app';
import { isInAppTheme, testTheme } from '../../test/themed-plugin';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';
import { NotesEditingProvider } from '../notes-context';
import { type SheetPlay, SheetPlayProvider } from '../sheet-play';
import { NotesWidget } from './notes-widget';
import type { WidgetProps } from './widget-props';

const field = { id: 'notes', widget: 'notes', bind: 'notes' };

function Editing({ children }: { children: ReactNode }) {
  return <NotesEditingProvider value={useTextDrafts()}>{children}</NotesEditingProvider>;
}

function renderNotes(notes = 'Owes Vex') {
  const changeWithUndo = vi.fn<SheetPlay['changeWithUndo']>(() => Promise.resolve(true));
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();

  const ui = (notes: string) => {
    const character = { systemId: 'x', values: {}, choices: {}, entries: [], play: { notes } };

    return (
      <Providers>
        <UnsavedInputProvider>
          {probe}
          <SheetPlayProvider value={{ isFrozen: false, change: vi.fn(), changeCurrent: vi.fn(), changeWithUndo }}>
            <PluginDisplay theme={testTheme}>
              <Editing>
                <NotesWidget {...({ character, field, label: 'Notes' } as unknown as WidgetProps)} />
              </Editing>
            </PluginDisplay>
          </SheetPlayProvider>
        </UnsavedInputProvider>
      </Providers>
    );
  };
  const { rerender } = render(ui(notes));
  return {
    changeWithUndo,
    user: userEvent.setup(),
    hasUnsavedInput,
    changeElsewhere: (text: string) => rerender(ui(text)),
  };
}

it.each(['Save', 'Cancel'])('announces changed notes until %s', async (button) => {
  const { user, hasUnsavedInput, changeWithUndo } = renderNotes();
  await user.click(await screen.findByRole('button', { name: 'Change Notes' }));
  expect(hasUnsavedInput()).toBe(false);

  replaceMarkdownEditorText(await screen.findByRole('textbox', { name: 'Notes' }), 'Owes Vex 20 gold');
  expect(hasUnsavedInput()).toBe(true);

  await user.click(screen.getByRole('button', { name: button }));
  await waitFor(() => expect(hasUnsavedInput()).toBe(false));
  expect(changeWithUndo).toHaveBeenCalledTimes(button === 'Save' ? 1 : 0);
});

it.each([
  ['Add notes', ''],
  ['Change Notes', 'Owes Vex'],
])('keeps "%s", "Cancel" and "Save" in the look of the app', async (name, notes) => {
  const { user } = renderNotes(notes);
  const open = await screen.findByRole('button', { name });
  expect(isInAppTheme(open)).toBe(true);

  await user.click(open);

  expect(isInAppTheme(await screen.findByRole('button', { name: 'Cancel' }))).toBe(true);
  expect(isInAppTheme(screen.getByRole('button', { name: 'Save' }))).toBe(true);
  expect(isInAppTheme(screen.getByRole('textbox', { name: 'Notes' }))).toBe(false);
});

it.each([
  ['Owes Vex 30 gold', 'Saving replaces the text below.'],
  ['', 'It is empty now.'],
])('shows that the notes were changed to "%s" while they were edited', async (newer, hint) => {
  const { user, changeElsewhere, changeWithUndo } = renderNotes();
  await user.click(await screen.findByRole('button', { name: 'Change Notes' }));
  replaceMarkdownEditorText(await screen.findByRole('textbox', { name: 'Notes' }), 'Owes Vex 20 gold');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  changeElsewhere(newer);

  expect(await screen.findByRole('alert')).toHaveTextContent(`${hint}${newer}`);
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveTextContent('Owes Vex 20 gold');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(changeWithUndo).toHaveBeenCalledOnce());
});
