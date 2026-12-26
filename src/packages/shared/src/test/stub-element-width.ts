import { act } from '@testing-library/react';
import { vi } from 'vitest';

export const stubbedScrollBar = 11;

export function stubElementWidth(first: number) {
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
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, width, 0));
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(stubbedScrollBar);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockImplementation(() => (scrolls ? 1 : 0));

  return {
    resize(next: number, pageScrolls = false) {
      width = next;
      scrolls = pageScrolls;
      act(() => observers.forEach((observer) => observer.report()));
    },
  };
}
