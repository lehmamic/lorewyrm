import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';

import { UnsavedInputProvider } from '../../app-steering/unsaved-input-context';
import { PluginDisplay } from '../../plugin-display/plugin-display';
import { Providers } from '../../test/render-app';
import { isInAppTheme, testTheme } from '../../test/themed-plugin';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';
import { SheetPlayProvider } from '../sheet-play';
import { NotesWidget } from './notes-widget';
import type { WidgetProps } from './widget-props';

function renderNotes(notes = 'Owes Vex') {
  const change = vi.fn();
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();

  const character = { systemId: 'x', values: {}, choices: {}, entries: [], play: { notes } };
  render(
    <Providers>
      <UnsavedInputProvider>
        {probe}
        <SheetPlayProvider value={{ isFrozen: false, change, changeWithUndo: vi.fn() }}>
          <PluginDisplay theme={testTheme}>
            <NotesWidget {...({ character, label: 'Notes' } as unknown as WidgetProps)} />
          </PluginDisplay>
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

it.each([
  ['Write notes', ''],
  ['Edit notes', 'Owes Vex'],
])('keeps "%s", "Cancel" and "Save" in the look of the app', async (name, notes) => {
  const { user } = renderNotes(notes);
  const open = await screen.findByRole('button', { name });
  expect(isInAppTheme(open)).toBe(true);

  await user.click(open);

  expect(isInAppTheme(await screen.findByRole('button', { name: 'Cancel' }))).toBe(true);
  expect(isInAppTheme(screen.getByRole('button', { name: 'Save' }))).toBe(true);
  expect(isInAppTheme(screen.getByRole('textbox', { name: 'Notes' }))).toBe(false);
});
