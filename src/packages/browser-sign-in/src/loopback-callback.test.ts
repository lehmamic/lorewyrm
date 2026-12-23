import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { beforeEach, describe, expect, it } from 'vitest';

import { redirectUri, waitForAuthorizationCallback } from './loopback-callback.ts';

let port: number;

beforeEach(async () => {
  port = await freePort();
});

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port: free } = server.address() as AddressInfo;
      server.close(() => resolve(free));
    });
  });
}

const answer = (query: string) => fetch(`${redirectUri(port)}?${query}`, { headers: { Connection: 'close' } });

describe('waitForAuthorizationCallback', () => {
  it('returns code and state and frees the port', async () => {
    const callback = waitForAuthorizationCallback(port);

    const response = await answer('code=abc&state=xyz');

    expect(await response.text()).toContain('Signed in to Lorewyrm');
    await expect(callback).resolves.toEqual({ code: 'abc', state: 'xyz' });

    const next = waitForAuthorizationCallback(port);
    await answer('code=second&state=xyz');
    await expect(next).resolves.toEqual({ code: 'second', state: 'xyz' });
  });

  it.each([
    ['error=access_denied&state=xyz', 'access_denied'],
    ['state=xyz', 'carries no code'],
    ['code=abc', 'carries no code'],
  ])('rejects the answer %s', async (query, message) => {
    const callback = expect(waitForAuthorizationCallback(port)).rejects.toThrow(message);

    await answer(query);

    await callback;
  });

  it('ignores other addresses and waits on', async () => {
    const callback = waitForAuthorizationCallback(port);

    const other = await fetch(`http://127.0.0.1:${port}/favicon.ico`, { headers: { Connection: 'close' } });
    expect(other.status).toBe(404);

    await answer('code=abc&state=xyz');
    await expect(callback).resolves.toEqual({ code: 'abc', state: 'xyz' });
  });

  it('rejects when the port is taken', async () => {
    const first = waitForAuthorizationCallback(port);

    await expect(waitForAuthorizationCallback(port)).rejects.toThrow('EADDRINUSE');

    await answer('code=abc&state=xyz');
    await first;
  });
});
