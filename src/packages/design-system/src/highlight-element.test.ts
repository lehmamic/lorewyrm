import { afterEach, describe, expect, it, vi } from 'vitest';

import { highlightElement } from './highlight-element';

describe('highlightElement', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('scrolls to the element and outlines it for a moment', () => {
    vi.useFakeTimers();
    const element = document.createElement('h2');
    const scroll = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);

    highlightElement(element);
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
    vi.advanceTimersByTime(2000);
    highlightElement(element);
    vi.advanceTimersByTime(2000);
    expect(element).toHaveAttribute('data-spotlight');

    vi.advanceTimersByTime(1000);
    expect(element).not.toHaveAttribute('data-spotlight');
  });

  it('does not scroll smoothly with reduced motion', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const element = document.createElement('h2');
    const scroll = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);

    highlightElement(element);

    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'auto' });
  });
});
