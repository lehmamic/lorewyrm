import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadProviderMetadata, requestAccessToken } from './provider-metadata.ts';

const failWith = (cause?: Error) =>
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed', { cause })));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadProviderMetadata', () => {
  it.each([
    [new Error('getaddrinfo ENOTFOUND auth.example.com'), 'getaddrinfo ENOTFOUND auth.example.com'],
    [Object.assign(new AggregateError([]), { code: 'ECONNREFUSED' }), 'ECONNREFUSED'],
    [undefined, 'fetch failed'],
  ])('names the address and the cause of a broken connection: %s', async (cause, reason) => {
    failWith(cause);

    await expect(loadProviderMetadata('https://auth.example.com/realms/test/')).rejects.toThrow(
      `The connection to Keycloak at https://auth.example.com/realms/test/.well-known/openid-configuration failed (${reason}).`,
    );
  });
});

describe('requestAccessToken', () => {
  it('names the address and the cause without the secret', async () => {
    failWith(new Error('unexpected redirect'));

    await expect(
      requestAccessToken('https://auth.example.com/token', { client_secret: 'top-secret', code: 'one-time-code' }),
    ).rejects.toThrow(
      /^The connection to Keycloak at https:\/\/auth\.example\.com\/token failed \(unexpected redirect\)\.$/,
    );
  });
});
