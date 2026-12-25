import '@lorewyrm/design-system/tokens.css';

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { HeadingFont } from '@lorewyrm/design-system';

import { deferred } from '../test/deferred';
import { useFontsReady } from './use-fonts-ready';

const load = vi.fn<(font: string) => Promise<unknown>>();

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load, ready: Promise.resolve() } });
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(document, 'fonts');
});

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

it('waits for the heading font of the theme', async () => {
  const font = deferred<void>();
  load.mockReturnValue(font.promise);
  const { result } = renderHook(() => useFontsReady(HeadingFont.Serif));
  await settle();

  expect(load).toHaveBeenCalledWith(expect.stringContaining('Source Serif 4 Variable'));
  expect(result.current).toBe(false);

  font.resolve();
  await settle();
  expect(result.current).toBe(true);
});

it('goes on without a font that fails', async () => {
  load.mockRejectedValue(new Error('offline'));
  const { result } = renderHook(() => useFontsReady(HeadingFont.Serif));
  await settle();

  expect(result.current).toBe(true);
});

it('goes on without a font that never arrives', async () => {
  load.mockReturnValue(new Promise(() => undefined));
  const { result } = renderHook(() => useFontsReady(HeadingFont.Serif));
  await settle();
  expect(result.current).toBe(false);

  await act(() => vi.advanceTimersByTimeAsync(5_000));

  expect(result.current).toBe(true);
});
