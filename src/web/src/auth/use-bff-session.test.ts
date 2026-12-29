import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Locale } from '@lorewyrm/shared';

import { useBffSession } from './use-bff-session';

const assign = vi.fn();
const fetchUser = vi.fn<() => Promise<Response>>();

const signedIn = () =>
  Promise.resolve(Response.json({ subject: 'user-1', displayName: 'Mira Stone', email: 'mira@example.test' }));
const status = (code: number) => () => Promise.resolve(new Response(null, { status: code }));
const noNetwork = () => Promise.reject(new TypeError('Failed to fetch'));

const connection = (isOnline: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
const comeOnline = () =>
  act(() => {
    window.dispatchEvent(new Event('online'));
  });

async function loaded() {
  const hook = renderHook(useBffSession);
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchUser);
  vi.stubGlobal('location', { pathname: '/', search: '', assign });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useBffSession', () => {
  it('knows the signed-in person', async () => {
    fetchUser.mockImplementation(signedIn);

    const { result } = await loaded();

    expect(result.current.user).toEqual({ displayName: 'Mira Stone', email: 'mira@example.test' });
    expect(result.current.unreachable).toBeUndefined();
  });

  it.each([401, 403])('is signed out after %s', async (code) => {
    fetchUser.mockImplementation(status(code));

    const { result } = await loaded();

    expect(result.current.user).toBeNull();
    expect(result.current.unreachable).toBeUndefined();
  });

  it.each([
    ['no network', noNetwork],
    ['a server error', status(500)],
    ['a gateway error', status(502)],
  ])('is unreachable with %s', async (_case, answer) => {
    fetchUser.mockImplementation(answer);

    const { result } = await loaded();

    expect(result.current.user).toBeNull();
    expect(result.current.unreachable).toBeDefined();
  });

  it('asks again when the connection is back, and stays unreachable meanwhile', async () => {
    fetchUser.mockImplementation(noNetwork);
    const { result } = await loaded();
    fetchUser.mockImplementation(signedIn);

    comeOnline();
    expect(result.current.isLoading).toBe(true);
    expect(result.current.unreachable).toBeDefined();

    await waitFor(() => expect(result.current.user?.displayName).toBe('Mira Stone'));
    expect(result.current.unreachable).toBeUndefined();
  });

  it('asks again on retry', async () => {
    fetchUser.mockImplementation(noNetwork);
    const { result } = await loaded();
    fetchUser.mockImplementation(status(401));

    act(() => result.current.unreachable!.retry());

    await waitFor(() => expect(result.current.unreachable).toBeUndefined());
    expect(result.current.isLoading).toBe(false);
  });

  it('signs in only with a connection', async () => {
    fetchUser.mockImplementation(status(401));
    const { result } = await loaded();
    connection(false);

    act(() => result.current.signIn(Locale.German));
    expect(assign).not.toHaveBeenCalled();
    expect(result.current.unreachable).toBeDefined();

    connection(true);
    act(() => result.current.signIn(Locale.German));
    expect(assign).toHaveBeenCalledWith('/bff/login?returnUrl=%2F&locale=de');
  });

  it('ends the session at the server once the connection is back after a sign-out without one', async () => {
    fetchUser.mockImplementation(signedIn);
    const { result } = await loaded();
    connection(false);

    act(() => result.current.signOut());
    expect(result.current.user).toBeNull();
    expect(result.current.unreachable).toBeDefined();
    expect(assign).not.toHaveBeenCalled();

    connection(true);
    comeOnline();

    expect(assign).toHaveBeenCalledWith('/bff/logout');
    expect(fetchUser).toHaveBeenCalledOnce();
  });

  it('asks again by itself while the server is down', async () => {
    vi.useFakeTimers();
    fetchUser.mockImplementationOnce(status(502)).mockImplementation(signedIn);
    const { result } = renderHook(useBffSession);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.unreachable).toBeDefined();

    await act(() => vi.advanceTimersByTimeAsync(30_000));

    expect(result.current.user?.displayName).toBe('Mira Stone');
    vi.useRealTimers();
  });
});
