import { afterEach, describe, expect, it, vi } from 'vitest';

import { supportedApiVersions } from '@lorewyrm/plugin-api';

import { fetchGraphQL } from './fetch-graphql';

describe('fetchGraphQL', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('tells the server which plugin API versions the app can run', async () => {
    const send = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ data: {} })));
    vi.stubGlobal('fetch', send);

    await fetchGraphQL({ query: '{ viewer { id } }', variables: {} });

    expect(new Headers(send.mock.calls[0]![1]!.headers).get('X-Plugin-Api')).toBe(supportedApiVersions.join(', '));
  });
});
