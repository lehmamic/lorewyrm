import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, relative, sep } from 'node:path';

import type {
  PluginProblem,
  PreviewEvent,
  PreviewEventsPath,
  PreviewPagePolicy,
  PreviewProblemsPath,
  PreviewState,
  PreviewStatePath,
  PreviewWorkerFile,
  PreviewWorkerPolicy,
} from '@lorewyrm/plugin-preview/protocol';

const statePath: PreviewStatePath = '/state';
const eventsPath: PreviewEventsPath = '/events';
const problemsPath: PreviewProblemsPath = '/problems';
const workerFile: PreviewWorkerFile = 'assets/plugin-worker.js';
const pagePolicy: PreviewPagePolicy = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:";
const workerPolicy: PreviewWorkerPolicy = "default-src 'none'; script-src 'self' 'unsafe-eval'";
const maxProblemBytes = 64 * 1024;

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

type PageFile = { content: Buffer; type: string; policy: string };

export type PreviewServer = { address: string; changed: () => void; close: () => Promise<void> };

function pageFiles(folder: string): Map<string, PageFile> {
  const files = new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((item) => item.isFile())
      .map((item) => {
        const file = join(item.parentPath, item.name);
        const name = relative(folder, file).split(sep).join('/');
        const type = contentTypes[extname(name)] ?? 'application/octet-stream';
        const policy = name === workerFile ? workerPolicy : pagePolicy;
        return [`/${name}`, { content: readFileSync(file), type, policy }];
      }),
  );
  const index = files.get('/index.html');
  if (index) {
    files.set('/', index);
  }
  return files;
}

export async function startPreviewServer({
  pageFolder,
  state,
  onProblem,
}: {
  pageFolder: string;
  state: () => PreviewState;
  onProblem: (problem: PluginProblem) => void;
}): Promise<PreviewServer> {
  const files = pageFiles(pageFolder);
  const listeners = new Set<ServerResponse>();
  const changedEvent: PreviewEvent = { kind: 'changed' };
  const message = `data: ${JSON.stringify(changedEvent)}\n\n`;
  let hosts: string[] = [];

  const answer = (response: ServerResponse, status: number, type?: string, content?: string | Buffer) => {
    response.writeHead(status, type ? { 'Content-Type': type } : {}).end(content);
  };

  const server = createServer((request, response) => {
    response.setHeader('Content-Security-Policy', pagePolicy);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    const { host, origin } = request.headers;
    if (!hosts.includes(host ?? '') || (origin !== undefined && !hosts.some((own) => origin === `http://${own}`))) {
      answer(response, 403);
      return;
    }
    const path = (request.url ?? '').split('?')[0]!;
    if (request.method === 'POST' && path === problemsPath) {
      receiveProblem(request, response);
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      answer(response, 405);
      return;
    }
    if (path === statePath) {
      answer(response, 200, contentTypes['.json'], JSON.stringify(state()));
      return;
    }
    if (path === eventsPath) {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      response.write(message);
      listeners.add(response);
      response.on('close', () => listeners.delete(response));
      return;
    }
    const file = files.get(path);
    if (!file) {
      answer(response, 404);
      return;
    }
    response.setHeader('Content-Security-Policy', file.policy);
    answer(response, 200, file.type, file.content);
  });

  function receiveProblem(request: IncomingMessage, response: ServerResponse): void {
    if (!request.headers['content-type']?.startsWith('application/json')) {
      answer(response, 415);
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= maxProblemBytes) {
        chunks.push(chunk);
      }
    });
    request.on('end', () => {
      if (size > maxProblemBytes) {
        answer(response, 413);
        return;
      }
      const problem = parseProblem(Buffer.concat(chunks).toString('utf8'));
      if (!problem) {
        answer(response, 400);
        return;
      }
      onProblem(problem);
      answer(response, 204);
    });
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;
  hosts = [`127.0.0.1:${port}`, `localhost:${port}`];

  return {
    address: `http://127.0.0.1:${port}/`,
    changed: () => listeners.forEach((listener) => listener.write(message)),
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

function parseProblem(text: string): PluginProblem | null {
  try {
    const { revision, operation, detail } = (JSON.parse(text) ?? {}) as Partial<Record<keyof PluginProblem, unknown>>;
    return typeof revision === 'number' && typeof operation === 'string' && typeof detail === 'string'
      ? { revision, operation, detail }
      : null;
  } catch {
    return null;
  }
}
