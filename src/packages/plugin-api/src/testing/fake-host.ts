import { isEntryId } from '../entry-id.ts';
import { createScriptHost, type HostScripts, hostScripts } from '../host/index.ts';
import type { HostApiV1, PluginBundle } from '../v1/contract.ts';
import type { Entry, PluginOperation } from '../v1/schema-types.ts';
import { toRuleEntry } from './rule-entry.ts';

export type FakeHostOptions = {
  entries?: Entry[];
  compendium?: readonly Entry[];
  extraShims?: string[];
  refusesInvalidIds?: boolean;
};

export type CallOptions = { seed?: number; locale?: string; findEntry?: (id: string) => Entry | null };

export type FakeHost = {
  load: (bundle: PluginBundle) => void;
  call: (pluginId: string, operation: PluginOperation, input: unknown, options?: CallOptions) => unknown;
  hasHook: (pluginId: string, hook: PluginOperation) => boolean;
};

function scriptsWith(extraShims: string[] = []): HostScripts {
  return { primitives: hostScripts.primitives, shims: [...hostScripts.shims, ...extraShims] };
}

export function createFakeHost(options: FakeHostOptions = {}): FakeHost {
  const entriesByPlugin = new Map<string, Map<string, string>>();
  const shared = new Map((options.entries ?? []).map((entry) => [entry.id, JSON.stringify(entry)]));
  const compendium = new Map((options.compendium ?? []).map((entry) => [entry.id, JSON.stringify(toRuleEntry(entry))]));
  let current: string | null = null;
  let findEntry: CallOptions['findEntry'];
  const host = createScriptHost(scriptsWith(options.extraShims), (id) => {
    if (options.refusesInvalidIds && !isEntryId(id)) {
      throw new Error(
        `INVALID_ENTRY_ID: the plugin asked for the entry "${id}", which is no entry id (<system>:<type>:<slug>). Check the id before host.entries.get().`,
      );
    }
    if (findEntry) {
      const entry = findEntry(id);
      return entry ? JSON.stringify(entry) : null;
    }
    return current === null
      ? null
      : (compendium.get(id) ?? entriesByPlugin.get(current)?.get(id) ?? shared.get(id) ?? null);
  });

  function as<T>(pluginId: string, action: () => T): T {
    current = pluginId;
    try {
      return action();
    } finally {
      current = null;
    }
  }

  return {
    load: (bundle) => {
      entriesByPlugin.set(
        bundle.manifest.id,
        new Map(bundle.pack.entries.map((entry) => [entry.id, JSON.stringify(entry)])),
      );
      as(bundle.manifest.id, () => host.register(bundle.manifest, bundle.script));
    },
    hasHook: (pluginId, hook) => host.hasHook(pluginId, hook),
    call: (pluginId, operation, input, callOptions = {}) => {
      findEntry = callOptions.findEntry;
      try {
        return JSON.parse(
          as(pluginId, () =>
            host.dispatch(pluginId, operation, JSON.stringify(input), callOptions.seed ?? 0, callOptions.locale),
          ),
        ) as unknown;
      } finally {
        findEntry = undefined;
      }
    },
  };
}

export function createTestHostApi(options: { entries?: Entry[]; seed?: number; locale?: string } = {}): HostApiV1 {
  const entries = new Map((options.entries ?? []).map((entry) => [entry.id, JSON.stringify(entry)]));
  return createScriptHost(hostScripts, (id) => entries.get(id) ?? null).hostApi(1, options.seed, options.locale);
}
