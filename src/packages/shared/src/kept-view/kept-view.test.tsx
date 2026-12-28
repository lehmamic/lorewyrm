import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { UnsavedInputProvider, useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { createUnsavedInputProbe } from '../test/unsaved-input-probe';
import { KeptView } from './kept-view';

function Editor({ onActive }: { onActive?: () => () => void }) {
  const [text, setText] = useState('');
  useAnnounceUnsavedInput(text !== '');
  useEffect(() => onActive?.(), [onActive]);

  return <input aria-label="Note" value={text} onChange={(event) => setText(event.target.value)} />;
}

function setUp(isShown: boolean) {
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const stop = vi.fn();
  const start = vi.fn(() => stop);
  const ui = (view: 'shown' | 'hidden' | 'gone') => (
    <UnsavedInputProvider>
      {probe}
      {view !== 'gone' && (
        <KeptView isShown={view === 'shown'}>
          <Editor onActive={start} />
        </KeptView>
      )}
    </UnsavedInputProvider>
  );
  const { rerender } = render(ui(isShown ? 'shown' : 'hidden'));

  return {
    user: userEvent.setup(),
    show: () => rerender(ui('shown')),
    hide: () => rerender(ui('hidden')),
    remove: () => rerender(ui('gone')),
    hasUnsavedInput,
    start,
    stop,
  };
}

describe('KeptView', () => {
  it('renders nothing before it is shown for the first time', () => {
    const { show, start } = setUp(false);
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument();
    expect(start).not.toHaveBeenCalled();

    show();

    expect(screen.getByLabelText('Note')).toBeVisible();
  });

  it('keeps the input while it is hidden and stops its effects', async () => {
    const { user, hide, show, stop } = setUp(true);
    await user.type(screen.getByLabelText('Note'), 'Bridge');

    hide();
    expect(screen.getByLabelText('Note')).not.toBeVisible();
    expect(stop).toHaveBeenCalledOnce();

    show();
    expect(screen.getByLabelText('Note')).toBeVisible();
    expect(screen.getByLabelText('Note')).toHaveValue('Bridge');
  });

  it('still announces unsaved input while it is hidden', async () => {
    const { user, hide, show, hasUnsavedInput } = setUp(true);
    await user.type(screen.getByLabelText('Note'), 'Bridge');
    expect(hasUnsavedInput()).toBe(true);

    hide();
    expect(hasUnsavedInput()).toBe(true);

    show();
    expect(hasUnsavedInput()).toBe(true);
    await user.clear(screen.getByLabelText('Note'));
    expect(hasUnsavedInput()).toBe(false);
  });

  it.each(['shown', 'hidden'])('announces nothing any more when it is removed while it is %s', async (view) => {
    const { user, hide, remove, hasUnsavedInput } = setUp(true);
    await user.type(screen.getByLabelText('Note'), 'Bridge');
    if (view === 'hidden') {
      hide();
    }

    remove();

    expect(hasUnsavedInput()).toBe(false);
  });

  it('announces nothing any more when the input is saved while it is hidden', async () => {
    const { probe, hasUnsavedInput } = createUnsavedInputProbe();
    let finishSave = () => {};
    function Saving() {
      const [isDirty, setIsDirty] = useState(true);
      useAnnounceUnsavedInput(isDirty);
      useEffect(() => {
        finishSave = () => setIsDirty(false);
      }, []);
      return null;
    }
    const ui = (isShown: boolean) => (
      <UnsavedInputProvider>
        {probe}
        <KeptView isShown={isShown}>
          <Saving />
        </KeptView>
      </UnsavedInputProvider>
    );
    const { rerender } = render(ui(true));
    rerender(ui(false));
    expect(hasUnsavedInput()).toBe(true);

    act(() => finishSave());

    await waitFor(() => expect(hasUnsavedInput()).toBe(false));
  });

  it('announces the input of a hidden view in a view that is hidden and shown again', async () => {
    const { probe, hasUnsavedInput } = createUnsavedInputProbe();
    const ui = (isOuterShown: boolean, isInnerShown: boolean) => (
      <UnsavedInputProvider>
        {probe}
        <KeptView isShown={isOuterShown}>
          <KeptView isShown={isInnerShown}>
            <Editor />
          </KeptView>
        </KeptView>
      </UnsavedInputProvider>
    );
    const { rerender } = render(ui(true, true));
    await userEvent.type(screen.getByLabelText('Note'), 'Bridge');

    for (const [isOuterShown, isInnerShown] of [
      [true, false],
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ] as const) {
      rerender(ui(isOuterShown, isInnerShown));
      expect(hasUnsavedInput()).toBe(true);
    }

    await userEvent.clear(screen.getByLabelText('Note'));
    expect(hasUnsavedInput()).toBe(false);
  });
});
