import { afterEach, describe, expect, it, vi } from 'vitest';

import { supportedApiVersions } from '@lorewyrm/plugin-api';

import { executeGraphQL } from './api-client';
import type { OidcSession } from './auth/oidc-session';
import type { StudioConfig } from './studio-config';

describe('executeGraphQL', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('tells the server which plugin API versions the Studio can run', async () => {
    const send = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ data: {} })));
    vi.stubGlobal('fetch', send);

    await executeGraphQL(
      { apiUrl: 'https://api.example' } as StudioConfig,
      { accessToken: () => Promise.resolve('token') } as unknown as OidcSession,
      { query: '{ viewer { id } }' },
    );

    const headers = new Headers(send.mock.calls[0]![1]!.headers);
    expect(headers.get('X-Plugin-Api')).toBe(supportedApiVersions.join(', '));
    expect(headers.get('Authorization')).toBe('Bearer token');
  });
});
