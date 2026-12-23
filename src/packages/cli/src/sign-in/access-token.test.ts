import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { accessTokenFor } from './access-token.ts';
import { signInWithBrowser } from './sign-in-with-browser.ts';

vi.mock('./sign-in-with-browser.ts', () => ({ signInWithBrowser: vi.fn(() => Promise.resolve('from the browser')) }));

const issuer = 'https://auth.example.com/realms/test';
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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('accessTokenFor', () => {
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
});
