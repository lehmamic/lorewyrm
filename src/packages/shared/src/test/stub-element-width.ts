import { act } from '@testing-library/react';
import { vi } from 'vitest';

export function stubElementWidth(first: number, scrollBar = 11) {
  let width = first;
  let scrolls = false;
  const observers = new Set<WidthObserver>();

  class WidthObserver implements ResizeObserver {
    private readonly targets = new Set<Element>();
    private readonly callback: ResizeObserverCallback;

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }

    observe(target: Element) {
      this.targets.add(target);
      observers.add(this);
    }
    unobserve(target: Element) {
      this.targets.delete(target);
    }
    disconnect() {
      observers.delete(this);
    }
    report() {
      const entries = Array.from(this.targets, (target) => ({ target, contentRect: new DOMRect(0, 0, width, 0) }));
      this.callback(entries as unknown as ResizeObserverEntry[], this);
    }
  }

  vi.stubGlobal('ResizeObserver', WidthObserver);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const isScrollBarProbe = this.style.overflowY === 'scroll';
    return new DOMRect(0, 0, isScrollBarProbe ? scrollBar : width, 0);
  });
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockImplementation(() => (scrolls ? 1 : 0));

  return {
    resize(next: number, pageScrolls = false) {
      width = next;
      scrolls = pageScrolls;
      act(() => observers.forEach((observer) => observer.report()));
    },
  };
}
