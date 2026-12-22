import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSearchDraft } from './use-search-draft';

function renderDraft(initial = '') {
  const onSubmit = vi.fn<(value: string) => void>();
  const { result, rerender } = renderHook(({ value }) => useSearchDraft(value, onSubmit), {
    initialProps: { value: initial },
  });

  return {
    onSubmit,
    draft: () => result.current[0],
    type: (text: string) => {
      act(() => {
        result.current[1](text);
      });
    },
    wait: () => {
      act(() => {
        vi.advanceTimersByTime(250);
      });
    },
    commit: (value: string) => rerender({ value }),
  };
}

describe('useSearchDraft', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('keeps letters typed while the submitted search is still pending', () => {
    const search = renderDraft();

    search.type('gob');
    search.wait();
    search.type('gobl');
    search.commit('gob');

    expect(search.draft()).toBe('gobl');
    search.wait();
    expect(search.onSubmit.mock.calls).toEqual([['gob'], ['gobl']]);
  });

  it('keeps the draft when several submitted searches arrive late', () => {
    const search = renderDraft();

    search.type('gob');
    search.wait();
    search.type('gobl');
    search.wait();
    search.type('goblin');
    search.commit('gob');
    search.commit('gobl');

    expect(search.draft()).toBe('goblin');
  });

  it('takes over a value that was set from outside', () => {
    const search = renderDraft();

    search.type('gob');
    search.wait();
    search.commit('gob');
    search.commit('');
    expect(search.draft()).toBe('');

    search.commit('gob');
    expect(search.draft()).toBe('gob');
    search.wait();
    expect(search.onSubmit).toHaveBeenCalledTimes(1);
  });
});
