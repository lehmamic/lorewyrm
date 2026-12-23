import { spawn } from 'node:child_process';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { waitForAuthorizationCallback } from '@lorewyrm/browser-sign-in';

import { renewBrowserSignIn, signInWithBrowser } from './sign-in-with-browser.ts';

vi.mock('node:child_process', () => ({
  spawn: vi.fn(() => ({
    on() {
      return this;
    },
    unref: () => undefined,
  })),
}));
vi.mock('@lorewyrm/browser-sign-in', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  waitForAuthorizationCallback: vi.fn(),
}));

const request = vi.fn<typeof fetch>((url) =>
  Promise.resolve(
    url === 'https://auth.example.com/token'
      ? Response.json({ access_token: 'token', refresh_token: 'refresh', expires_in: 300 })
      : Response.json({
          authorization_endpoint: 'https://auth.example.com/auth',
          token_endpoint: 'https://auth.example.com/token',
        }),
  ),
);

const openedAddress = () => new URL(vi.mocked(spawn).mock.calls[0]![1].at(-1)!);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', request);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('signInWithBrowser', () => {
  it('exchanges the code of its own sign-in', async () => {
    vi.mocked(waitForAuthorizationCallback).mockImplementation(async () => {
      await vi.waitFor(() => expect(spawn).toHaveBeenCalled());
      return { code: 'code', state: openedAddress().searchParams.get('state')! };
    });

    await expect(signInWithBrowser('https://auth.example.com')).resolves.toMatchObject({
      accessToken: 'token',
      refreshToken: 'refresh',
    });

    expect(openedAddress().searchParams.get('code_challenge_method')).toBe('S256');
    expect(Object.fromEntries(request.mock.calls[1]![1]!.body as URLSearchParams)).toMatchObject({
      client_id: 'lorewyrm-studio',
      grant_type: 'authorization_code',
      code: 'code',
    });
  });

  it('refuses the answer to another sign-in', async () => {
    vi.mocked(waitForAuthorizationCallback).mockResolvedValue({ code: 'code', state: 'foreign' });

    await expect(signInWithBrowser('https://auth.example.com')).rejects.toThrow('does not belong to this sign-in');
    expect(request).toHaveBeenCalledOnce();
  });
});

describe('renewBrowserSignIn', () => {
  it('exchanges the refresh token without a browser', async () => {
    await expect(renewBrowserSignIn('https://auth.example.com', 'old')).resolves.toMatchObject({
      accessToken: 'token',
    });

    expect(Object.fromEntries(request.mock.calls[1]![1]!.body as URLSearchParams)).toEqual({
      client_id: 'lorewyrm-studio',
      grant_type: 'refresh_token',
      refresh_token: 'old',
    });
    expect(spawn).not.toHaveBeenCalled();
  });
});
