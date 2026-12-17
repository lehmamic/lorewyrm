import { createScriptHost, type HostScripts, type PluginBundle, type PluginOperation } from '@dm-tool/system-api';

import { PluginError } from '../plugin-error';
import { PluginErrorKind } from '../plugin-error-kind';

export type PluginRuntime = {
  load: (bundle: PluginBundle) => void;
  call: (pluginId: string, operation: PluginOperation, input: unknown, seed: number) => unknown;
};

export function createPluginRuntime(scripts: HostScripts): PluginRuntime {
  const entriesByPlugin = new Map<string, Map<string, string>>();
  let currentPluginId: string | null = null;
  const host = createScriptHost(scripts, (id) =>
    currentPluginId === null ? null : (entriesByPlugin.get(currentPluginId)?.get(id) ?? null),
  );

  function runAs<T>(pluginId: string, action: () => T): T {
    currentPluginId = pluginId;
    try {
      return action();
    } finally {
      currentPluginId = null;
    }
  }

  return {
    load: (bundle) => {
      const pluginId = bundle.manifest.id;
      const previous = entriesByPlugin.get(pluginId);
      entriesByPlugin.set(
        pluginId,
        new Map(Object.entries(bundle.entries).map(([id, entry]) => [id, JSON.stringify(entry)])),
      );
      try {
        runAs(pluginId, () => host.register(bundle.manifest, bundle.source));
      } catch (error) {
        if (previous) {
          entriesByPlugin.set(pluginId, previous);
        } else {
          entriesByPlugin.delete(pluginId);
        }
        throw toPluginError(error, pluginId, 'load');
      }
    },
    call: (pluginId, operation, input, seed) => {
      try {
        return JSON.parse(
          runAs(pluginId, () => host.dispatch(pluginId, operation, JSON.stringify(input), seed)),
        ) as unknown;
      } catch (error) {
        throw toPluginError(error, pluginId, operation);
      }
    },
  };
}

export function toPluginError(error: unknown, pluginId: string, operation: string): PluginError {
  if (error instanceof PluginError) {
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof RangeError || (error instanceof Error && error.name === 'InternalError')) {
    return /call stack|too much recursion/i.test(message)
      ? new PluginError(PluginErrorKind.RecursionLimit, pluginId, operation, `exceeded the call stack (${message}).`)
      : new PluginError(PluginErrorKind.MemoryLimit, pluginId, operation, `ran out of memory (${message}).`);
  }
  if (message.startsWith('UNSUPPORTED_API')) {
    return new PluginError(PluginErrorKind.UnsupportedApi, pluginId, operation, message);
  }
  if (message.startsWith('UNKNOWN_PLUGIN')) {
    return new PluginError(PluginErrorKind.UnknownPlugin, pluginId, operation, message);
  }
  return new PluginError(PluginErrorKind.ScriptError, pluginId, operation, message);
}
