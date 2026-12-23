import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { accessTokenSource } from './access-token.ts';
import { renewBrowserSignIn, signInWithBrowser } from './sign-in-with-browser.ts';
import { toTokenSet } from './token-set.ts';

vi.mock('./sign-in-with-browser.ts', () => ({ signInWithBrowser: vi.fn(), renewBrowserSignIn: vi.fn() }));

const issuer = 'https://auth.example.com/realms/test';
const accessTokenFor = (...args: Parameters<typeof accessTokenSource>) => accessTokenSource(...args)();
const tokens = (accessToken: string, expiresIn: number, refreshToken?: string) =>
  toTokenSet({ access_token: accessToken, expires_in: expiresIn, refresh_token: refreshToken });
let tokenAnswer: Response;
const request = vi.fn<typeof fetch>((url) =>
  Promise.resolve(
    url === `${issuer}/.well-known/openid-configuration`
      ? Response.json({ token_endpoint: 'https://auth.example.com/token' })
      : tokenAnswer,
  ),
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', request);
  tokenAnswer = Response.json({ access_token: 'from the secret' });
  vi.mocked(signInWithBrowser).mockResolvedValue(tokens('from the browser', 300, 'first'));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('accessTokenSource', () => {
  it('signs in with the client credentials', async () => {
    await expect(accessTokenFor(issuer, { CI: 'true', LOREWYRM_PUBLISHER_SECRET: 'top-secret\n' })).resolves.toBe(
      'from the secret',
    );

    const [url, options] = request.mock.calls[1]!;
    expect(url).toBe('https://auth.example.com/token');
    expect(options).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(Object.fromEntries(options!.body as URLSearchParams)).toEqual({
      grant_type: 'client_credentials',
      client_id: 'lorewyrm-publisher',
      client_secret: 'top-secret',
    });
    expect(signInWithBrowser).not.toHaveBeenCalled();
  });

  it('does not show a rejected secret', async () => {
    tokenAnswer = new Response('top-secret is wrong', { status: 401 });

    await expect(accessTokenFor(issuer, { LOREWYRM_PUBLISHER_SECRET: 'top-secret' })).rejects.toThrow(
      /^Keycloak rejected the token request \(401\)\.$/,
    );
  });

  it.each([{}, { LOREWYRM_PUBLISHER_SECRET: '' }])('does not wait for a browser in CI: %o', async (environment) => {
    await expect(accessTokenFor(issuer, { ...environment, CI: 'true' })).rejects.toThrow(
      'LOREWYRM_PUBLISHER_SECRET is not set',
    );
    expect(signInWithBrowser).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it.each([{}, { CI: 'false' }])('opens the browser outside CI: %o', async (environment) => {
    await expect(accessTokenFor(issuer, environment)).resolves.toBe('from the browser');
  });

  it('keeps the token while it is valid', async () => {
    const accessToken = accessTokenSource(issuer, {});

    await accessToken();
    await expect(accessToken()).resolves.toBe('from the browser');

    expect(signInWithBrowser).toHaveBeenCalledOnce();
    expect(renewBrowserSignIn).not.toHaveBeenCalled();
  });

  it('renews an expiring token without the browser', async () => {
    vi.mocked(signInWithBrowser).mockResolvedValue(tokens('expiring', 20, 'first'));
    vi.mocked(renewBrowserSignIn)
      .mockResolvedValueOnce(tokens('renewed', 20, 'second'))
      .mockResolvedValueOnce(tokens('renewed again', 300, 'third'));
    const accessToken = accessTokenSource(issuer, {});

    await accessToken();
    await expect(accessToken()).resolves.toBe('renewed');
    await expect(accessToken()).resolves.toBe('renewed again');

    expect(vi.mocked(renewBrowserSignIn).mock.calls).toEqual([
      [issuer, 'first'],
      [issuer, 'second'],
    ]);
    expect(signInWithBrowser).toHaveBeenCalledOnce();
  });

  it('opens the browser again when the renewal is rejected', async () => {
    vi.mocked(signInWithBrowser).mockResolvedValueOnce(tokens('expiring', 0, 'first'));
    vi.mocked(renewBrowserSignIn).mockRejectedValueOnce(new Error('rejected'));
    const accessToken = accessTokenSource(issuer, {});

    await accessToken();
    await expect(accessToken()).resolves.toBe('from the browser');

    expect(signInWithBrowser).toHaveBeenCalledTimes(2);
  });

  it('uses the secret again when its token expires', async () => {
    const accessToken = accessTokenSource(issuer, { LOREWYRM_PUBLISHER_SECRET: 'top-secret' });

    await accessToken();
    tokenAnswer = Response.json({ access_token: 'second' });

    await expect(accessToken()).resolves.toBe('second');
    expect(signInWithBrowser).not.toHaveBeenCalled();
  });
});
