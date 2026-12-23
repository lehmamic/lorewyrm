import { pluginKey } from '@lorewyrm/plugin-api';
import { hostScripts } from '@lorewyrm/plugin-api/host';

import { lockWorkerScope } from './lock-worker-scope';
import { createPluginRuntime, toPluginError } from './plugin-runtime';
import type { WorkerMessage, WorkerRequest } from './worker-protocol';

const runtime = createPluginRuntime(hostScripts);

const postMessage = self.postMessage.bind(self);

function respond(message: WorkerMessage) {
  postMessage(message);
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

lockWorkerScope();
respond({ type: 'ready' });
