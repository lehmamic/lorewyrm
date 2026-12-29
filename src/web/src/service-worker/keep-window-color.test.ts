import { describe, expect, it, vi } from 'vitest';

import { keepWindowColor } from './keep-window-color';

describe('keepWindowColor', () => {
  it('follows the surface color of the theme', async () => {
    document.head.innerHTML = `
      <meta name="theme-color" content="start">
      <style>[data-theme='dark'] { --surface: black; } [data-theme='light'] { --surface: white; }</style>`;
    const color = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content');
    document.documentElement.dataset.theme = 'dark';

    keepWindowColor(document);
    expect(color()).toBe('black');
    document.documentElement.dataset.theme = 'light';

    await vi.waitFor(() => expect(color()).toBe('white'));
  });
});
