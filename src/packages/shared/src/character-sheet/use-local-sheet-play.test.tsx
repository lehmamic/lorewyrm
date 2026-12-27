import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { Providers } from '../test/render-app';
import { useLocalSheetPlay } from './use-local-sheet-play';

const initial = { used: { hp: 1 }, notes: 'Owes the ferry' };

const wrapper = ({ children }: { children: ReactNode }) => <Providers>{children}</Providers>;

describe('useLocalSheetPlay', () => {
  it('changes the values and undoes one change', async () => {
    const user = userEvent.setup();
    const { result } = renderHook(() => useLocalSheetPlay({ initial }), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => result.current.play.change({ notes: null }));
    expect(result.current.values).toEqual({ used: { hp: 1 } });

    await act(async () => {
      void result.current.play.changeWithUndo({ title: 'Hit', patch: { used: { hp: 4 } } });
      await Promise.resolve();
    });
    expect(result.current.values).toEqual({ used: { hp: 4 } });

    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(result.current.values).toEqual({ used: { hp: 1 } });
  });

  it('undoes against the newest values, also those that were played after the change', async () => {
    const user = userEvent.setup();
    const { result } = renderHook(() => useLocalSheetPlay({ initial }), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());

    await act(async () => {
      void result.current.play.changeWithUndo({
        title: 'Hit',
        patch: { used: { hp: 4 } },
        undoPatch: ({ used }) => ({ used: { hp: (used?.hp ?? 0) - 3 } }),
      });
      await Promise.resolve();
    });
    act(() => result.current.play.change({ used: { hp: 9 } }));

    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(result.current.values.used).toEqual({ hp: 6 });
  });

  it('follows changed initial values until something is played', async () => {
    const { result, rerender } = renderHook((props) => useLocalSheetPlay(props), {
      wrapper,
      initialProps: { initial },
    });
    await waitFor(() => expect(result.current).not.toBeNull());

    rerender({ initial: { used: { hp: 2 }, notes: 'Paid the ferry' } });
    expect(result.current.values).toEqual({ used: { hp: 2 }, notes: 'Paid the ferry' });

    act(() => result.current.play.change({ used: { hp: 3 } }));
    expect(result.current.values).toEqual({ used: { hp: 3 }, notes: 'Paid the ferry' });

    rerender({ initial });
    expect(result.current.values).toEqual({ used: { hp: 3 }, notes: 'Paid the ferry' });
  });
});
