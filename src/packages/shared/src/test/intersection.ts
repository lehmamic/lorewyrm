import { act } from '@testing-library/react';
import { onTestFinished, vi } from 'vitest';

export function stubIntersections() {
  const observed = new Map<Element, IntersectionObserverCallback>();

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly elements: Element[] = [];
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe(element: Element) {
        this.elements.push(element);
        observed.set(element, this.callback);
      }
      disconnect() {
        this.elements.forEach((element) => observed.delete(element));
      }
    },
  );
  onTestFinished(() => void vi.unstubAllGlobals());

  return {
    isObserved: (element: Element) => observed.has(element),
    scrollToTheEnd: () =>
      act(() => {
        [...observed].forEach(([target, callback]) =>
          callback([{ isIntersecting: true, target } as IntersectionObserverEntry], null!),
        );
      }),
    scrollIntoViewport: (element: Element) =>
      act(() => {
        observed.get(element)?.([{ isIntersecting: true, target: element } as IntersectionObserverEntry], null!);
      }),
  };
}
