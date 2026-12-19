import { createServer, request as httpRequest, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { McpAccess } from './agent-adapter';
import { McpProxy } from './mcp-proxy';

const tools = [
  { name: 'get_campaign', annotations: { readOnlyHint: true } },
  { name: 'delete_article', annotations: { destructiveHint: true } },
  { name: 'create_article' },
];

type Received = { method: string; url?: string; authorization?: string; body: string; cookie?: string };

let api: Server;
let received: Received[];
let proxy: McpProxy;
let hasEventStream: boolean;
const accessToken = vi.fn<() => Promise<string | null>>();
const app = vi.fn((sessionId: string, body: Buffer) =>
  Promise.resolve({
    status: 200,
    body: { sessionId, method: (JSON.parse(body.toString()) as { method: string }).method },
  }),
);

beforeEach(async () => {
  received = [];
  app.mockClear();
  hasEventStream = true;
  accessToken.mockReset().mockResolvedValueOnce('token-1').mockResolvedValue('token-2');
  api = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += String(chunk)));
    request.on('end', () => {
      const { authorization, cookie } = request.headers;
      received.push({ method: request.method!, url: request.url, authorization, body, cookie });
      const message = JSON.parse(body) as { id: number; method: string };
      const result = message.method === 'tools/list' ? { tools } : { ok: message.method };
      const answer = JSON.stringify({ jsonrpc: '2.0', id: message.id, result });
      response.writeHead(200, {
        'content-type': hasEventStream ? 'text/event-stream' : 'application/json',
        'set-cookie': 'a=b',
      });
      response.end(hasEventStream ? `event: message\ndata: ${answer}\n\n` : answer);
    });
  });
  await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
  proxy = new McpProxy({ apiUrl: `http://127.0.0.1:${(api.address() as AddressInfo).port}`, accessToken, app });
});

afterEach(async () => {
  await proxy.stop();
  api.close();
});

function send(
  { url, secret }: McpAccess,
  method: string,
  { params, headers = {} }: { params?: object; headers?: Record<string, string> } = {},
) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${secret}`, cookie: 'x=y', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 7, method, params }),
  });
}

const open = (isReadOnly = false) => proxy.open('session', { isReadOnly });

describe('McpProxy', () => {
  it('forwards with a fresh token per request and never with the secret', async () => {
    const access = await open();
    const response = await send(access, 'ping');
    await send(access, 'tools/call', { params: { name: 'create_article' } });

    await expect(response.text()).resolves.toContain('"ok":"ping"');
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(received.map(({ authorization }) => authorization)).toEqual(['Bearer token-1', 'Bearer token-2']);
    expect(JSON.stringify(received)).not.toContain(access.secret);
    expect(received[0]).toMatchObject({ url: '/mcp', cookie: undefined });
  });

  it('refuses a wrong secret, a web page, another path and a closed session', async () => {
    const access = await open();

    expect((await send({ ...access, secret: 'wrong' }, 'ping')).status).toBe(401);
    expect((await send(access, 'ping', { headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect((await send({ ...access, url: access.url.replace('/mcp', '/graphql') }, 'ping')).status).toBe(404);
    proxy.close('session');
    expect((await send(access, 'ping')).status).toBe(401);
    expect(received).toEqual([]);
  });

  it('refuses a foreign host name', async () => {
    const { url, secret } = await open();
    const status = await new Promise((resolve, reject) => {
      httpRequest(url, { method: 'POST', headers: { host: 'evil.example', authorization: `Bearer ${secret}` } })
        .on('response', (response) => resolve(response.statusCode))
        .on('error', reject)
        .end('{}');
    });

    expect(status).toBe(403);
  });

  it('answers 401 when nobody is signed in', async () => {
    accessToken.mockReset().mockResolvedValue(null);

    expect((await send(await open(), 'ping')).status).toBe(401);
    expect(received).toEqual([]);
  });

  it.each([true, false])('shows a job only tools that read (event stream: %s)', async (isEventStream) => {
    hasEventStream = isEventStream;
    const text = await (await send(await open(true), 'tools/list')).text();

    expect(text).toContain('get_campaign');
    expect(text).not.toContain('article');
  });

  it('lets a job call only tools that read', async () => {
    const access = await open(true);
    const allowed = await send(access, 'tools/call', { params: { name: 'get_campaign' } });
    const refused = await send(access, 'tools/call', { params: { name: 'create_article' } });

    await expect(allowed.text()).resolves.toContain('"ok":"tools/call"');
    await expect(refused.json()).resolves.toMatchObject({ id: 7, error: { code: -32_601 } });
    expect(received.filter(({ body }) => body.includes('create_article'))).toEqual([]);
  });

  it('answers for the app itself, without the API and an access token', async () => {
    const access = await open();
    const response = await send({ ...access, url: access.appUrl! }, 'ping');

    await expect(response.json()).resolves.toEqual({ sessionId: 'session', method: 'ping' });
    expect(accessToken).not.toHaveBeenCalled();
    expect(received).toEqual([]);
  });

  it('protects the app like the data', async () => {
    const access = await open();
    const atApp = { ...access, url: access.appUrl! };

    expect((await send({ ...atApp, secret: 'wrong' }, 'ping')).status).toBe(401);
    expect((await send(atApp, 'ping', { headers: { origin: 'https://evil.example' } })).status).toBe(403);
    const get = await fetch(atApp.url, { headers: { authorization: `Bearer ${access.secret}` } });
    expect(get.status).toBe(405);
    proxy.close('session');
    expect((await send(atApp, 'ping')).status).toBe(401);
    expect(app).not.toHaveBeenCalled();
  });

  it('keeps the app from a job', async () => {
    const access = await open(true);
    expect(access.appUrl).toBeUndefined();

    expect((await send({ ...access, url: access.url.replace('/mcp', '/app') }, 'ping')).status).toBe(403);
    expect(app).not.toHaveBeenCalled();
  });
});
