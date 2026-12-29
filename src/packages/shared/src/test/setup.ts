import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeEach } from 'vitest';

import { installCanvasTestPolyfill, installEditorTestPolyfills } from '@lorewyrm/design-system/testing';

import { trackTimers } from './leftover-timers';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

class IntersectionObserverStub {
  observe() {}
  disconnect() {}
}

globalThis.IntersectionObserver ??= IntersectionObserverStub as unknown as typeof IntersectionObserver;

Element.prototype.scrollIntoView ??= function scrollIntoView() {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};

window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

installEditorTestPolyfills();
installCanvasTestPolyfill();

configure({ asyncUtilTimeout: 5_000 });

const timers = trackTimers();

afterEach(() => {
  cleanup();
});

afterAll(() => {
  // Why: a hover card forgets a timer on leave and blur, and it fails the run once the window is gone.
  timers.clearLeftover();
});

beforeEach(() => {
  window.localStorage.clear();
});
