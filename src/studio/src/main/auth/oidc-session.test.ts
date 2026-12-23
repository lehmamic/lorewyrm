import { shell } from 'electron';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OidcSession } from './oidc-session';
import type { TokenSet } from './token-set';
import { clearTokens, loadTokens, saveTokens } from './token-store';

vi.mock('electron', () => ({ shell: { openExternal: vi.fn(() => Promise.resolve()) } }));
vi.mock('@lorewyrm/browser-sign-in', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  redirectUri: () => 'http://127.0.0.1:1/callback',
  waitForAuthorizationCallback: () => Promise.resolve({ code: 'code', state: 'other' }),
}));
vi.mock('./token-store', () => ({ loadTokens: vi.fn(), saveTokens: vi.fn(), clearTokens: vi.fn() }));

const config = {
  issuer: 'https://auth.example.com',
  apiUrl: 'https://api.example.com',
  webUrl: 'https://example.com',
  clientId: 'studio',
  redirectPort: 1,
};
const idToken = `x.${Buffer.from(JSON.stringify({ sub: '1', name: 'Mira', email: 'mira@example.com' })).toString('base64url')}.x`;
const expired: TokenSet = { accessToken: 'old', refreshToken: 'refresh', idToken, expiresAt: 0 };
const metadata = {
  authorization_endpoint: 'https://auth.example.com/auth',
  token_endpoint: 'https://auth.example.com/token',
  end_session_endpoint: 'https://auth.example.com/logout',
};

describe('OidcSession', () => {
  let stored: TokenSet | null;
  let onRejected: () => void;
  let session: OidcSession;
  let answerToken: () => Promise<Response>;
  const request = vi.fn((url: string) =>
    url.endsWith('openid-configuration')
      ? Promise.resolve(Response.json(metadata))
      : url === metadata.token_endpoint
        ? answerToken()
        : Promise.resolve(new Response()),
  );
  const renewed = () => Promise.resolve(Response.json({ access_token: 'new', expires_in: 300 }));

  beforeEach(() => {
    vi.clearAllMocks();
    stored = expired;
    vi.mocked(loadTokens).mockImplementation(() => Promise.resolve(stored));
    vi.mocked(saveTokens).mockImplementation((tokens) => {
      stored = tokens;
      return Promise.resolve();
    });
    vi.mocked(clearTokens).mockImplementation(() => {
      stored = null;
      return Promise.resolve();
    });
    vi.stubGlobal('fetch', request);
    answerToken = renewed;
    onRejected = vi.fn<() => void>();
    session = new OidcSession(config, onRejected);
    return () => vi.unstubAllGlobals();
  });

  it.each([
    ['offline', () => Promise.reject(new TypeError('fetch failed'))],
    ['a server error', () => Promise.resolve(new Response(null, { status: 503 }))],
  ])('keeps the login after %s and refreshes later', async (_name, answer) => {
    answerToken = answer;
    await expect(session.accessToken()).resolves.toBeNull();
    expect(stored).toBe(expired);
    expect(onRejected).not.toHaveBeenCalled();

    answerToken = renewed;
    await expect(session.accessToken()).resolves.toBe('new');
    expect(stored).toMatchObject({ accessToken: 'new', refreshToken: 'refresh' });
  });

  it('keeps the login when the metadata cannot be loaded', async () => {
    request.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(session.accessToken()).resolves.toBeNull();
    await expect(session.accessToken()).resolves.toBe('new');
  });

  it.each([400, 401])('deletes a login that Keycloak rejects with %i', async (status) => {
    answerToken = () => Promise.resolve(new Response(null, { status }));
    await expect(session.accessToken()).resolves.toBeNull();

    expect(stored).toBeNull();
    expect(onRejected).toHaveBeenCalledOnce();
    await expect(session.savedUser()).resolves.toBeNull();
  });

  it.each([
    ['de', 'de'],
    ['de-CH', 'de-CH'],
    [undefined, null],
    ['de en', null],
    [{ locale: 'de' }, null],
  ])('opens the login page for the locale %j with ui_locales %j', async (locale, expected) => {
    await expect(session.signIn(locale)).rejects.toThrow('does not belong to this sign-in');

    const url = new URL(vi.mocked(shell.openExternal).mock.calls[0]![0]);
    expect(url.searchParams.get('ui_locales')).toBe(expected);
  });

  it('knows the user of an expired login without a request', async () => {
    await expect(session.savedUser()).resolves.toEqual({ displayName: 'Mira', email: 'mira@example.com' });
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['succeeds', () => Response.json({ access_token: 'new', expires_in: 300 })],
    ['is rejected', () => new Response(null, { status: 400 })],
  ])('stays signed out when a running refresh %s after the sign-out', async (_name, answer) => {
    let resolve: (response: Response) => void = () => undefined;
    answerToken = () => new Promise<Response>((done) => (resolve = done));
    const token = session.accessToken();
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith(metadata.token_endpoint, expect.anything()));
    await session.signOut();
    resolve(answer());

    await expect(token).resolves.toBeNull();
    expect(stored).toBeNull();
    expect(saveTokens).not.toHaveBeenCalled();
    expect(onRejected).not.toHaveBeenCalled();
  });
});
