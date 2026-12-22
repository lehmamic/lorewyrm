import { Worker } from 'node:worker_threads';

import { build, type Rolldown } from 'vite';

import type { WorkerMessage, WorkerRequest, WorkerResponse } from '../worker-protocol';

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

export type BuiltWorker = {
  send: (request: WithoutId<WorkerRequest>) => Promise<WorkerResponse>;
  terminate: () => Promise<number>;
};

// Why: Node loads undici and other globals lazily, which fails once the worker has locked its scope.
const browserScope = `
const { parentPort } = require('node:worker_threads');
for (const name of Object.getOwnPropertyNames(globalThis)) {
  try { void globalThis[name]; } catch {}
}
function moveToPrototype(prototype, members) {
  for (const [name, value] of Object.entries(members)) {
    delete globalThis[name];
    Object.defineProperty(prototype, name, { value, configurable: true, writable: true, enumerable: true });
  }
}
class WorkerGlobalScope {}
class DedicatedWorkerGlobalScope extends WorkerGlobalScope {}
const nodeFetch = globalThis.fetch;
moveToPrototype(WorkerGlobalScope.prototype, {
  fetch: nodeFetch,
  importScripts() {},
  indexedDB: {},
  caches: {},
  fonts: {},
  navigator: {},
  futureNetworkApi() {},
  addEventListener: (type, listener) => parentPort.on(type, (data) => listener({ data })),
});
moveToPrototype(DedicatedWorkerGlobalScope.prototype, {
  postMessage: (message) => parentPort.postMessage(message),
});
for (const name of ['XMLHttpRequest', 'FontFace', 'RTCPeerConnection', 'WebTransport', 'WebSocketStream', 'Worker']) {
  Object.defineProperty(globalThis, name, { value: class {}, configurable: true, writable: true });
}
Object.setPrototypeOf(globalThis, DedicatedWorkerGlobalScope.prototype);
globalThis.self = globalThis;
nodeFetch('data:,x').then((response) => response.text()).then(() => new Promise((resolve) => setTimeout(resolve, 100))).then(() => {
  delete globalThis.require;
  delete globalThis.process;
`;

async function buildWorker(): Promise<string> {
  const result = (await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      target: 'es2023',
      rollupOptions: {
        input: `${import.meta.dirname}/../plugin-worker.ts`,
        output: { format: 'iife' },
      },
    },
  })) as Rolldown.RolldownOutput;
  return result.output[0].code;
}

export async function startBuiltWorker(): Promise<BuiltWorker> {
  const worker = new Worker(`${browserScope}\n${await buildWorker()}\n});`, { eval: true });
  const pending = new Map<number, { resolve: (response: WorkerResponse) => void; reject: (error: Error) => void }>();
  let nextId = 0;
  await new Promise<void>((resolve, reject) => {
    worker.on('error', (error: Error) => {
      reject(error);
      pending.forEach((request) => request.reject(error));
    });
    worker.on('message', (message: WorkerMessage) => {
      if ('type' in message) {
        resolve();
      } else {
        pending.get(message.id)?.resolve(message);
      }
    });
  });
  return {
    send: (request) =>
      new Promise((resolve, reject) => {
        nextId += 1;
        pending.set(nextId, { resolve, reject });
        worker.postMessage({ id: nextId, ...request });
      }),
    terminate: () => worker.terminate(),
  };
}
