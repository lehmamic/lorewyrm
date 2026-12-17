import type { PluginBundle, PluginOperation } from '@dm-tool/system-api';

import type { PluginErrorKind } from '../plugin-error-kind';

export type WorkerRequest =
  | { id: number; type: 'load'; bundle: PluginBundle }
  | { id: number; type: 'call'; pluginId: string; operation: PluginOperation; input: unknown; seed: number };

export type WorkerFailure = { kind: PluginErrorKind; pluginId: string; operation: string; detail: string };

export type WorkerResponse =
  { id: number; ok: true; result: unknown } | { id: number; ok: false; error: WorkerFailure };

export type WorkerReady = { type: 'ready' };

export type WorkerMessage = WorkerResponse | WorkerReady;
