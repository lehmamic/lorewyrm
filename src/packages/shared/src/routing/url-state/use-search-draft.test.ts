import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSearchDraft } from './use-search-draft';

function renderDraft(initial = '') {
  const onSubmit = vi.fn<(value: string) => void>();
  const { result, rerender } = renderHook(({ value, key }) => useSearchDraft(value, onSubmit, key), {
    initialProps: { value: initial, key: 'first' },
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
    commit: (value: string, key = 'first') => rerender({ value, key }),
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

  it('drops a submitted search that a navigation replaced before it was rendered', () => {
    const search = renderDraft();

    search.type('gob');
    search.wait();
    search.commit('', 'back');

    expect(search.draft()).toBe('');
    search.wait();
    expect(search.onSubmit).toHaveBeenCalledTimes(1);
  });

  it('keeps letters that are not submitted yet when a navigation keeps the search', () => {
    const search = renderDraft();

    search.type('gob');
    search.commit('', 'other');

    expect(search.draft()).toBe('gob');
    search.wait();
    expect(search.onSubmit).toHaveBeenCalledExactlyOnceWith('gob');
  });

  it('shows a submitted search again when an earlier navigation is rendered first', () => {
    const search = renderDraft();

    search.type('gob');
    search.wait();
    search.commit('', 'earlier');
    search.commit('gob', 'submitted');

    expect(search.draft()).toBe('gob');
  });
});
