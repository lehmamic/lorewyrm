import { pluginKey } from '@dm-tool/system-api';
import { hostScripts } from '@dm-tool/system-api/host';

import { createPluginRuntime, toPluginError } from './plugin-runtime';
import type { WorkerMessage, WorkerRequest } from './worker-protocol';

const blockedGlobals = [
  'fetch',
  'XMLHttpRequest',
  'importScripts',
  'WebSocket',
  'EventSource',
  'indexedDB',
  'caches',
  'BroadcastChannel',
  'Worker',
];

for (const name of blockedGlobals) {
  Object.defineProperty(globalThis, name, { value: undefined, configurable: false, writable: false });
}

const runtime = createPluginRuntime(hostScripts);

Math.random = () => {
  throw new Error('Math.random is not available in a plugin, use host.dice.');
};
Object.defineProperty(globalThis, 'Date', { value: undefined, configurable: false, writable: false });

function respond(message: WorkerMessage) {
  self.postMessage(message);
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  const pluginId = request.type === 'load' ? pluginKey(request.bundle.manifest) : request.pluginId;
  const operation = request.type === 'load' ? 'load' : request.operation;
  try {
    const result = request.type === 'load' ? runtime.load(request.bundle) : runtime.call(request);
    respond({ id: request.id, ok: true, result });
  } catch (error) {
    const failure = toPluginError(error, pluginId, operation);
    respond({
      id: request.id,
      ok: false,
      error: {
        kind: failure.kind,
        pluginId: failure.pluginId,
        operation: failure.operation,
        detail: failure.detail,
        missingEntries: failure.missingEntries,
      },
    });
  }
});

respond({ type: 'ready' });
