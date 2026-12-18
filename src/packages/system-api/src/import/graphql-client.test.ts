import { afterEach, describe, expect, it, vi } from 'vitest';

import { createGraphQLClient } from '../../../../../tooling/import/graphql-client.ts';

const client = createGraphQLClient('https://api.example.com', 'secret');

function answer(status: number, body: string) {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createGraphQLClient', () => {
  it('sends the query with the token', async () => {
    const fetchMock = answer(200, '{"data":{"myWorlds":[]}}');

    expect(await client('query { myWorlds { id } }')).toEqual({ myWorlds: [] });
    const [url, request] = fetchMock.mock.calls[0]!;
    expect((url as URL).href).toBe('https://api.example.com/graphql');
    expect(request).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer secret' } });
  });

  it.each([
    [200, '{"errors":[{"message":"Field missing"}]}', 'Field missing'],
    [200, '{"data":{"createWorld":{"world":null,"errors":[{"message":"Name taken"}]}}}', 'Name taken'],
    [401, '', 'has expired (401)'],
    [502, '<html></html>', 'did not answer like the GraphQL endpoint (502)'],
    [200, '{}', 'Is the server up to date?'],
  ])('throws on %i %s', async (status, body, message) => {
    answer(status, body);

    await expect(client('query { x }')).rejects.toThrow(message);
  });

  it('names the reason of a broken connection without the token', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed', { cause: new Error('ECONNREFUSED') })));

    await expect(client('query { x }')).rejects.toThrow('https://api.example.com failed (ECONNREFUSED)');
  });
});
