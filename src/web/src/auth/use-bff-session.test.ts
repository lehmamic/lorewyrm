import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Locale } from '@lorewyrm/shared';

import { signOutStorageKey, useBffSession } from './use-bff-session';

const stored = new Map<string, string>();
const storage = {
  get: (key: string) => stored.get(key) ?? null,
  set: (key: string, value: string) => void stored.set(key, value),
  remove: (key: string) => void stored.delete(key),
};
const render = () => renderHook(() => useBffSession(storage));

const assign = vi.fn();
const fetchUser = vi.fn<() => Promise<Response>>();

const signedIn = () =>
  Promise.resolve(Response.json({ subject: 'user-1', displayName: 'Mira Stone', email: 'mira@example.test' }));
const status = (code: number) => () => Promise.resolve(new Response(null, { status: code }));
const noNetwork = () => Promise.reject(new TypeError('Failed to fetch'));

const comeOnline = () =>
  act(() => {
    window.dispatchEvent(new Event('online'));
  });

async function loaded() {
  const hook = render();
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchUser);
  vi.stubGlobal('location', { pathname: '/', search: '', assign });
});

afterEach(() => {
  cleanup();
  stored.clear();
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
    ['no network', noNetwork, true],
    ['a server error', status(500), false],
    ['a gateway error', status(502), false],
  ])('is unreachable with %s', async (_case, answer, isOffline) => {
    fetchUser.mockImplementation(answer);

    const { result } = await loaded();

    expect(result.current.user).toBeNull();
    expect(result.current.unreachable).toMatchObject({ isOffline });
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

  it.each([
    ['without a connection', noNetwork],
    ['while the server is down', status(502)],
  ])('stays in the app when somebody signs in %s', async (_case, answer) => {
    fetchUser.mockImplementationOnce(status(401)).mockImplementation(answer);
    const { result } = await loaded();

    act(() => result.current.signIn(Locale.German));
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.unreachable).toBeDefined());
    expect(assign).not.toHaveBeenCalled();
  });

  it('goes to the sign-in when the server answers', async () => {
    fetchUser.mockImplementation(status(401));
    const { result } = await loaded();

    act(() => result.current.signIn(Locale.German));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/bff/login?returnUrl=%2F&locale=de'));
  });

  it('signs out at the server', async () => {
    fetchUser.mockImplementation(signedIn);
    const { result } = await loaded();

    act(() => result.current.signOut());

    await waitFor(() => expect(assign).toHaveBeenCalledExactlyOnceWith('/bff/logout'));
  });

  it('ends the session once the server answers after a sign-out without a connection, also after a restart', async () => {
    fetchUser.mockImplementationOnce(signedIn).mockImplementation(noNetwork);
    const { result, unmount } = await loaded();

    act(() => result.current.signOut());
    await waitFor(() => expect(result.current.unreachable).toBeDefined());
    expect(result.current.user).toBeNull();
    expect(assign).not.toHaveBeenCalled();
    unmount();

    fetchUser.mockImplementation(signedIn);
    const restarted = render();
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/bff/logout'));
    expect(restarted.result.current.user).toBeNull();
  });

  it('forgets the sign-out once the server has ended the session', async () => {
    storage.set(signOutStorageKey, 'true');
    fetchUser.mockImplementation(status(401));

    await loaded();

    expect(storage.get(signOutStorageKey)).toBeNull();
  });

  it.each([
    ['the server is down', status(502)],
    ['the network has no internet', noNetwork],
  ])('asks again by itself while %s, without a busy button', async (_case, answer) => {
    vi.useFakeTimers();
    fetchUser.mockImplementationOnce(answer).mockImplementationOnce(answer).mockImplementation(signedIn);
    const { result } = render();
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.unreachable).toBeDefined();

    act(() => void vi.advanceTimersByTime(5_000));
    expect(result.current.isLoading).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    expect(result.current.user?.displayName).toBe('Mira Stone');
    vi.useRealTimers();
  });
});
