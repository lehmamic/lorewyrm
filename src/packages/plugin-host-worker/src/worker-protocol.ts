import type { PluginErrorKind } from '@dm-tool/shared/rule-engine';
import type { Entry, PluginBundle, PluginOperation } from '@dm-tool/system-api';

export type CallRequest = {
  type: 'call';
  pluginId: string;
  operation: PluginOperation;
  input: unknown;
  seed: number;
  locale: string;
  entries: Record<string, Entry | null>;
  strictEntries: boolean;
};

export type LoadRequest = { type: 'load'; bundle: PluginBundle };

export type WorkerRequest = { id: number } & (LoadRequest | CallRequest);

export type WorkerFailure = {
  kind: PluginErrorKind;
  pluginId: string;
  operation: string;
  detail: string;
  missingEntries: string[];
};

export type WorkerResponse =
  { id: number; ok: true; result: unknown } | { id: number; ok: false; error: WorkerFailure };

export type WorkerReady = { type: 'ready' };

export type WorkerMessage = WorkerResponse | WorkerReady;
