import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLoadedPages } from './use-loaded-pages';

type Options = { onComplete?: (error: Error | null) => void };

function renderPages(page: number, total: number) {
  const requests: Array<{ count: number; complete: (error: Error | null) => void }> = [];
  const onPageChange = vi.fn<(page: number) => void>();
  const loadNext = vi.fn((count: number, { onComplete }: Options = {}) => {
    requests.push({ count, complete: (error) => onComplete?.(error) });
    return { dispose: () => undefined };
  });
  const { result, rerender } = renderHook(
    (state: { page: number; loaded: number; isLoadingNext: boolean }) =>
      useLoadedPages({
        ...state,
        listKey: 'all',
        onPageChange,
        hasNext: state.loaded < total,
        loadNext,
        pageSize: 50,
        maximumRequest: 200,
      }),
    { initialProps: { page, loaded: 50, isLoadingNext: false } },
  );

  return {
    requests,
    onPageChange,
    rerender,
    loadMore: () => act(() => result.current()),
    finish: (loaded: number, error: Error | null = null) => {
      rerender({ page, loaded: 50, isLoadingNext: true });
      act(() => requests.at(-1)!.complete(error));
      rerender({ page, loaded, isLoadingNext: false });
    },
  };
}

describe('useLoadedPages', () => {
  it('loads nothing more for the first page', () => {
    expect(renderPages(1, 500).requests).toHaveLength(0);
  });

  it('catches up in requests the server accepts', () => {
    const { requests, finish } = renderPages(6, 500);
    expect(requests.map(({ count }) => count)).toEqual([200]);

    finish(250);
    expect(requests.map(({ count }) => count)).toEqual([200, 50]);
  });

  it('stops at the end of the list', () => {
    const { requests, finish } = renderPages(6, 120);

    finish(120);

    expect(requests).toHaveLength(1);
  });

  it('stops after an error until the user asks for more', () => {
    const { requests, finish, loadMore } = renderPages(3, 500);

    finish(50, new Error('offline'));
    expect(requests).toHaveLength(1);

    loadMore();
    expect(requests[1]!.count).toBe(50);
  });

  it('stops when a request brings nothing', () => {
    const { requests, finish } = renderPages(3, 500);

    finish(50);

    expect(requests).toHaveLength(1);
  });

  it('writes the next page when the user loads more', () => {
    const { onPageChange, loadMore } = renderPages(1, 500);

    loadMore();

    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(2);
  });
});
