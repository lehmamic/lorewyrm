import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { stubIntersections } from '../test/intersection';
import { useLoadWhenVisible } from './use-load-when-visible';

function render(element: Element | null) {
  const onVisible = vi.fn();
  const hook = renderHook(({ loaded }) => useLoadWhenVisible(element, loaded, onVisible), {
    initialProps: { loaded: 10 },
  });
  return { ...hook, onVisible };
}

describe('useLoadWhenVisible', () => {
  it('asks once when the element comes into view', async () => {
    const view = stubIntersections();
    const element = document.createElement('div');
    const { onVisible, rerender } = render(element);

    expect(onVisible).not.toHaveBeenCalled();
    await view.scrollIntoViewport(element);
    rerender({ loaded: 10 });
    await view.scrollIntoViewport(element);

    expect(onVisible).toHaveBeenCalledTimes(1);
  });

  it('watches again after more was loaded', async () => {
    const view = stubIntersections();
    const element = document.createElement('div');
    const { onVisible, rerender } = render(element);

    await view.scrollIntoViewport(element);
    rerender({ loaded: 20 });
    await view.scrollIntoViewport(element);

    expect(onVisible).toHaveBeenCalledTimes(2);
  });

  it('watches nothing without an element', () => {
    const view = stubIntersections();
    const element = document.createElement('div');
    render(null);

    expect(view.isObserved(element)).toBe(false);
  });
});
