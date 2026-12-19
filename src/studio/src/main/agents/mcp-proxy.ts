import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { AppMcpResponse } from '../app-control/app-mcp';
import type { McpAccess } from './agent-adapter';
import { type Fields, listOf, objectOf, textOf } from './json-fields';

const host = '127.0.0.1';
const path = '/mcp';
const appPath = '/app';
const maximumBodyLength = 10 * 1024 * 1024;
const requestHeaders = ['content-type', 'accept', 'mcp-protocol-version', 'mcp-session-id', 'last-event-id'];
const responseHeaders = ['content-type', 'mcp-session-id', 'cache-control'];
const methods = ['GET', 'POST', 'DELETE'];
const harmlessMethods = /^(?:initialize|ping|notifications\/.+|tools\/list|tools\/call)$/;
const refusedCode = -32_601;

type ProxySession = { key: string; digest: Buffer; isReadOnly: boolean; readOnlyTools: Promise<Set<string>> | null };

export type McpProxyOptions = {
  apiUrl: string;
  accessToken: () => Promise<string | null>;
  app?: (sessionId: string, body: Buffer) => Promise<AppMcpResponse>;
  fetch?: typeof fetch;
};

const digestOf = (secret: string) => createHash('sha256').update(secret).digest();

async function readBody(request: IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    length += chunk.length;
    if (length > maximumBodyLength) {
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function parseMessages(body: Buffer): Fields[] | null {
  try {
    const value: unknown = JSON.parse(body.toString('utf8'));
    return Array.isArray(value) ? value.map(objectOf) : [objectOf(value)];
  } catch {
    return null;
  }
}

function messagesIn(contentType: string | null, text: string): unknown[] {
  return contentType?.includes('text/event-stream')
    ? text
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:') && line.slice(5).trim())
        .map((line) => JSON.parse(line.slice(5)) as unknown)
    : [JSON.parse(text) as unknown];
}

const isReadOnlyTool = (tool: Fields) => objectOf(tool.annotations).readOnlyHint === true;

function withoutWritingTools(message: unknown): unknown {
  if (Array.isArray(message)) {
    return message.map(withoutWritingTools);
  }
  const fields = objectOf(message);
  const result = objectOf(fields.result);
  return Array.isArray(result.tools)
    ? { ...fields, result: { ...result, tools: listOf(result.tools).filter(isReadOnlyTool) } }
    : message;
}

export class McpProxy {
  private readonly sessions = new Map<string, ProxySession>();
  private starting: Promise<Server> | null = null;
  private port = 0;

  constructor(private readonly options: McpProxyOptions) {}

  async open(key: string, { isReadOnly }: { isReadOnly: boolean }): Promise<McpAccess> {
    this.starting ??= this.listen();
    await this.starting;
    const secret = randomBytes(32).toString('base64url');
    this.sessions.set(key, { key, digest: digestOf(secret), isReadOnly, readOnlyTools: null });
    const origin = `http://${host}:${this.port}`;
    const hasApp = !isReadOnly && this.options.app !== undefined;
    return { url: `${origin}${path}`, ...(hasApp ? { appUrl: `${origin}${appPath}` } : {}), secret };
  }

  close(key: string): void {
    this.sessions.delete(key);
  }

  async stop(): Promise<void> {
    this.sessions.clear();
    const server = await this.starting;
    this.starting = null;
    server?.closeAllConnections();
    server?.close();
  }

  private listen(): Promise<Server> {
    return new Promise((resolve, reject) => {
      const server = createServer((request, response) => {
        this.handle(request, response).catch(() => {
          if (response.headersSent) {
            response.destroy();
          } else {
            response.writeHead(502).end();
          }
        });
      });
      server.once('error', (error) => {
        this.starting = null;
        reject(error);
      });
      server.listen(0, host, () => {
        this.port = (server.address() as AddressInfo).port;
        resolve(server);
      });
    });
  }

  private sessionOf(request: IncomingMessage): ProxySession | undefined {
    const digest = digestOf(/^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1] ?? '');
    return [...this.sessions.values()].filter((session) => timingSafeEqual(session.digest, digest))[0];
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.headers.origin !== undefined || request.headers.host !== `${host}:${this.port}`) {
      response.writeHead(403).end();
      return;
    }
    const session = this.sessionOf(request);
    if (!session) {
      response.writeHead(401).end();
      return;
    }
    if (request.url === appPath) {
      await this.handleApp(session, request, response);
      return;
    }
    if (request.url !== path) {
      response.writeHead(404).end();
      return;
    }
    if (!methods.includes(request.method ?? '')) {
      response.writeHead(405).end();
      return;
    }
    const body = await readBody(request);
    if (!body) {
      response.writeHead(413).end();
      return;
    }
    const token = await this.options.accessToken();
    if (!token) {
      response.writeHead(401).end();
      return;
    }

    let isList = false;
    if (session.isReadOnly && request.method === 'POST') {
      const messages = parseMessages(body);
      if (!messages) {
        response.writeHead(400).end();
        return;
      }
      if (!(await this.isAllowed(session, messages, token))) {
        this.refuse(response, messages);
        return;
      }
      isList = messages.some(({ method }) => method === 'tools/list');
    }
    await this.forward(request, response, { body, token, isList });
  }

  private async handleApp(
    { key, isReadOnly }: ProxySession,
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const { app } = this.options;
    if (isReadOnly || !app) {
      response.writeHead(403).end();
      return;
    }
    if (request.method !== 'POST') {
      response.writeHead(405, { allow: 'POST' }).end();
      return;
    }
    const body = await readBody(request);
    if (!body) {
      response.writeHead(413).end();
      return;
    }
    const answer = await app(key, body);
    response.writeHead(answer.status, answer.body === undefined ? {} : { 'content-type': 'application/json' });
    response.end(answer.body === undefined ? undefined : JSON.stringify(answer.body));
  }

  private async isAllowed(session: ProxySession, messages: Fields[], token: string): Promise<boolean> {
    if (messages.some(({ method }) => method !== undefined && !harmlessMethods.test(textOf(method)))) {
      return false;
    }
    const called = messages
      .filter(({ method }) => method === 'tools/call')
      .map(({ params }) => textOf(objectOf(params).name));
    if (called.length === 0) {
      return true;
    }
    session.readOnlyTools ??= this.loadReadOnlyTools(token).catch((error: unknown) => {
      session.readOnlyTools = null;
      throw error;
    });
    const readOnlyTools = await session.readOnlyTools;
    return called.every((name) => readOnlyTools.has(name));
  }

  private async loadReadOnlyTools(token: string): Promise<Set<string>> {
    const names = new Set<string>();
    let cursor: string | undefined;
    do {
      const response = await this.call(token, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: cursor ? { cursor } : {} }),
      });
      if (!response.ok) {
        throw new Error(`The tool list failed with ${response.status}.`);
      }
      const messages = messagesIn(response.headers.get('content-type'), await response.text());
      const result = objectOf(messages.map(objectOf).find((message) => message.result !== undefined)?.result);
      listOf(result.tools)
        .filter(isReadOnlyTool)
        .forEach(({ name }) => names.add(textOf(name)));
      cursor = textOf(result.nextCursor) || undefined;
    } while (cursor);
    return names;
  }

  private refuse(response: ServerResponse, messages: Fields[]): void {
    const errors = messages
      .filter(({ id }) => id !== undefined)
      .map(({ id }) => ({
        jsonrpc: '2.0',
        id,
        error: { code: refusedCode, message: 'This session can only use tools that read.' },
      }));
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(errors.length === 1 ? errors[0] : errors));
  }

  private call(token: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('authorization', `Bearer ${token}`);
    return (this.options.fetch ?? fetch)(`${this.options.apiUrl}${path}`, { ...init, headers, redirect: 'error' });
  }

  private async forward(
    request: IncomingMessage,
    response: ServerResponse,
    { body, token, isList }: { body: Buffer; token: string; isList: boolean },
  ): Promise<void> {
    const abort = new AbortController();
    response.on('close', () => abort.abort());
    const answer = await this.call(token, {
      method: request.method,
      headers: requestHeaders.flatMap((name): [string, string][] => {
        const value = request.headers[name];
        return typeof value === 'string' ? [[name, value]] : [];
      }),
      body: request.method === 'POST' ? new Uint8Array(body) : undefined,
      signal: abort.signal,
    });
    const contentType = answer.headers.get('content-type');
    const headers = Object.fromEntries(
      responseHeaders.flatMap((name) => {
        const value = answer.headers.get(name);
        return value === null ? [] : [[name, value]];
      }),
    );
    if (isList && answer.ok) {
      const messages = messagesIn(contentType, await answer.text()).map(withoutWritingTools);
      response.writeHead(answer.status, headers);
      response.end(
        contentType?.includes('text/event-stream')
          ? messages.map((message) => `event: message\ndata: ${JSON.stringify(message)}\n\n`).join('')
          : JSON.stringify(messages[0]),
      );
      return;
    }
    response.writeHead(answer.status, headers);
    if (!answer.body) {
      response.end();
      return;
    }
    await pipeline(Readable.fromWeb(answer.body as Parameters<typeof Readable.fromWeb>[0]), response);
  }
}
