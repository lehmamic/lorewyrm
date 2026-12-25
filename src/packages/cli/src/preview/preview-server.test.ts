import { mkdirSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PluginProblem } from '@lorewyrm/plugin-preview/protocol';

import { temporaryFolder } from '../test/fixtures.ts';
import { type PreviewServer, startPreviewServer } from './preview-server.ts';

const onProblem = vi.fn<(problem: PluginProblem) => void>();
let server: PreviewServer;

beforeEach(async () => {
  const pageFolder = temporaryFolder();
  mkdirSync(join(pageFolder, 'assets'));
  writeFileSync(join(pageFolder, 'index.html'), '<title>page</title>');
  writeFileSync(join(pageFolder, 'assets/plugin-worker.js'), '// worker');
  onProblem.mockReset();
  server = await startPreviewServer({
    pageFolder,
    state: () => ({ build: { kind: 'running' }, loaded: null }),
    onProblem,
  });
});

afterEach(() => server.close());

type Call = { path?: string; method?: string; headers?: Record<string, string>; body?: string };

function call({ path = '/', method = 'GET', headers = {}, body }: Call = {}) {
  const { port } = new URL(server.address);
  return new Promise<{ status: number; headers: Record<string, unknown>; body: string }>((resolve, reject) => {
    request({ host: '127.0.0.1', port, path, method, headers }, (response) => {
      let text = '';
      response.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
      response.on('end', () => resolve({ status: response.statusCode!, headers: response.headers, body: text }));
    })
      .on('error', reject)
      .end(body);
  });
}

const problem = { revision: 1, operation: 'deriveStats', detail: 'boom' };
const post = (body: string, headers: Record<string, string> = { 'Content-Type': 'application/json' }) =>
  call({ path: '/problems', method: 'POST', headers, body });

describe('startPreviewServer', () => {
  it('serves the page under its policy and the worker under its own', async () => {
    const page = await call({ path: '/?character=a&picture=1' });
    const worker = await call({ path: '/assets/plugin-worker.js' });

    expect(server.address).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect(page.body).toBe('<title>page</title>');
    expect(page.headers).toMatchObject({
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    });
    expect(worker.headers['content-security-policy']).toBe("default-src 'none'; script-src 'self' 'unsafe-eval'");
  });

  it('serves nothing but the files of the page', async () => {
    for (const path of ['/../package.json', '/%2e%2e/package.json', '/assets', '//', '/assets/other.js']) {
      expect((await call({ path })).status, path).toBe(404);
    }
    expect((await call({ method: 'PUT' })).status).toBe(405);
  });

  it('answers the state', async () => {
    expect(JSON.parse((await call({ path: '/state' })).body)).toEqual({ build: { kind: 'running' }, loaded: null });
  });

  it.each([
    [{ Host: 'evil.example' }],
    [{ Host: '127.0.0.1:1' }],
    [{ Origin: 'https://evil.example' }],
    [{ Origin: 'null' }],
  ])('refuses %o on every path', async (headers) => {
    for (const path of ['/', '/state', '/events', '/assets/plugin-worker.js']) {
      expect((await call({ path, headers })).status, path).toBe(403);
    }
    expect((await post(JSON.stringify(problem), { ...headers, 'Content-Type': 'application/json' })).status).toBe(403);
    expect(onProblem).not.toHaveBeenCalled();
  });

  it('allows its own page under both names', async () => {
    const { port } = new URL(server.address);

    expect((await call({ headers: { Origin: `http://127.0.0.1:${port}` } })).status).toBe(200);
    expect((await call({ headers: { Host: `localhost:${port}` } })).status).toBe(200);
  });

  it('takes a problem of the plugin', async () => {
    expect((await post(JSON.stringify(problem))).status).toBe(204);
    expect(onProblem).toHaveBeenCalledExactlyOnceWith(problem);
  });

  it.each([
    ['{', 400],
    ['{"revision":"1","operation":"x","detail":"y"}', 400],
    [JSON.stringify({ ...problem, detail: 'x'.repeat(70_000) }), 413],
  ])('refuses the problem %#', async (body, status) => {
    expect((await post(body)).status).toBe(status);
    expect(onProblem).not.toHaveBeenCalled();
  });

  it('takes a problem only as JSON', async () => {
    expect((await post(JSON.stringify(problem), { 'Content-Type': 'text/plain' })).status).toBe(415);
  });

  it('tells the listeners on connect and after every change', async () => {
    const stop = new AbortController();
    const response = await fetch(`${server.address}events`, { signal: stop.signal });
    const reader = response.body!.getReader();
    const read = async () => new TextDecoder().decode((await reader.read()).value);

    expect(await read()).toBe('data: {"kind":"changed"}\n\n');
    server.changed();
    expect(await read()).toBe('data: {"kind":"changed"}\n\n');
    stop.abort();
  });
});
