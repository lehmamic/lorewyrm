import { act, renderHook, waitFor } from '@testing-library/react';
import { useCallback, useMemo, useState } from 'react';
import { describe, expect, it } from 'vitest';

import { deferred } from '../test/deferred';
import { Providers } from '../test/render-app';
import { useQueuedValues } from './use-queued-values';

const key = 'fight';

async function setUp() {
  const server = { value: ['owl'] };
  const { result } = renderHook(
    () => {
      const [saved, setSaved] = useState(server.value);
      const store = useCallback((value: string[]) => {
        server.value = value;
        setSaved(value);
        return Promise.resolve();
      }, []);
      const queue = useQueuedValues<string[]>(
        useMemo(() => new Map([[key, saved]]), [saved]),
        useCallback((_: string, value: string[]) => store(value), [store]),
        useCallback(() => Promise.resolve(server.value), []),
      );
      return { ...queue, store };
    },
    { wrapper: Providers },
  );
  await waitFor(() => expect(result.current).not.toBeNull());
  const value = () => result.current.values.get(key);
  const change = (name: string) => act(() => result.current.change(key, (current) => [...current, name]));

  return { server, result, value, change };
}

describe('useQueuedValues with a second writer', () => {
  it('loses nobody when the value changes while the other one is writing', async () => {
    const { server, result, value, change } = await setUp();
    const gate = deferred<void>();

    await act(async () => {
      void result.current.write(key, async () => {
        await gate.promise;
        await result.current.store([...server.value, 'late']);
      });
    });
    expect(result.current.isSaving(key)).toBe(true);
    await change('vex');
    await change('mira');
    expect(value()).toEqual(['owl', 'vex', 'mira']);
    await act(async () => gate.resolve());

    await waitFor(() => expect(result.current.isSaving(key)).toBe(false));
    expect(server.value).toEqual(['owl', 'late', 'vex', 'mira']);
    expect(value()).toEqual(server.value);
  });

  it('writes after the changes that wait, and a failed write leaves them alone', async () => {
    const { server, result, value, change } = await setUp();

    await change('vex');
    await act(() => result.current.write(key, () => result.current.store([...server.value, 'late'])));
    expect(value()).toEqual(['owl', 'vex', 'late']);

    await act(() =>
      expect(result.current.write(key, () => Promise.reject(new Error('refused')))).rejects.toThrow('refused'),
    );
    await waitFor(() => expect(result.current.isSaving(key)).toBe(false));
    await change('mira');
    await waitFor(() => expect(server.value).toEqual(['owl', 'vex', 'late', 'mira']));
  });
});
