import { PluginError, PluginErrorKind } from '@dm-tool/shared/rule-engine';
import { type Entry, type PluginBundle, pluginKey } from '@dm-tool/system-api';
import { createScriptHost, type HostScripts } from '@dm-tool/system-api/host';

import type { CallRequest } from './worker-protocol';

export type PluginRuntime = {
  load: (bundle: PluginBundle) => void;
  call: (request: Omit<CallRequest, 'type'>) => unknown;
};

type CallScope = {
  pack: Map<string, string>;
  extra: Record<string, Entry | null>;
  strict: boolean;
  missing: Set<string>;
};

export function createPluginRuntime(scripts: HostScripts): PluginRuntime {
  const packs = new Map<string, Map<string, string>>();
  let scope: CallScope | null = null;
  const host = createScriptHost(scripts, (id) => {
    if (!scope) {
      return null;
    }
    const packed = scope.pack.get(id);
    if (packed !== undefined) {
      return packed;
    }
    if (id in scope.extra) {
      const extra = scope.extra[id];
      return extra ? JSON.stringify(extra) : null;
    }
    if (scope.strict) {
      scope.missing.add(id);
    }
    return null;
  });

  function within<T>(next: CallScope, action: () => T): T {
    scope = next;
    try {
      return action();
    } finally {
      scope = null;
    }
  }

  return {
    load: (bundle) => {
      const pluginId = pluginKey(bundle.manifest);
      const previous = packs.get(pluginId);
      const pack = new Map(bundle.pack.entries.map((entry) => [entry.id, JSON.stringify(entry)]));
      packs.set(pluginId, pack);
      try {
        within({ pack, extra: {}, strict: false, missing: new Set() }, () =>
          host.register({ ...bundle.manifest, id: pluginId }, bundle.script),
        );
      } catch (error) {
        if (previous) {
          packs.set(pluginId, previous);
        } else {
          packs.delete(pluginId);
        }
        throw toPluginError(error, pluginId, 'load');
      }
    },
    call: ({ pluginId, operation, input, seed, locale, entries, strictEntries }) => {
      const callScope: CallScope = {
        pack: packs.get(pluginId) ?? new Map(),
        extra: entries,
        strict: strictEntries,
        missing: new Set(),
      };
      let failure: unknown = null;
      let result: unknown;
      try {
        result = JSON.parse(
          within(callScope, () => host.dispatch(pluginId, operation, JSON.stringify(input), seed, locale)),
        );
      } catch (error) {
        failure = error;
      }
      if (callScope.missing.size > 0) {
        const missing = [...callScope.missing];
        throw new PluginError(
          PluginErrorKind.MissingEntry,
          pluginId,
          operation,
          `MISSING_ENTRY: ${missing.join(', ')}`,
          missing,
        );
      }
      if (failure !== null) {
        throw toPluginError(failure, pluginId, operation);
      }
      return result;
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
  if (message.startsWith('MISSING_ENTRY')) {
    return new PluginError(PluginErrorKind.MissingEntry, pluginId, operation, message);
  }
  return new PluginError(PluginErrorKind.ScriptError, pluginId, operation, message);
}
