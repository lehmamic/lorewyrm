import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { Providers } from '../test/render-app';
import { useLocalSheetPlay } from './use-local-sheet-play';

const initial = { used: { hp: 1 }, notes: 'Owes the ferry' };

const wrapper = ({ children }: { children: ReactNode }) => <Providers>{children}</Providers>;

describe('useLocalSheetPlay', () => {
  it('changes the values, undoes one change and starts again', async () => {
    const user = userEvent.setup();
    const { result } = renderHook(() => useLocalSheetPlay({ initial }), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => result.current.play.change({ notes: null }));
    expect(result.current.values).toEqual({ used: { hp: 1 } });

    await act(async () => {
      result.current.play.changeWithUndo({ title: 'Hit', patch: { used: { hp: 4 } } });
      await Promise.resolve();
    });
    expect(result.current.values).toEqual({ used: { hp: 4 } });

    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(result.current.values).toEqual({ used: { hp: 1 } });

    act(() => result.current.reset());
    expect(result.current.values).toEqual(initial);
  });
});
