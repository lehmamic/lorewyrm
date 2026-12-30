import type { HostApiV1 } from '../v1/contract.ts';
import type { PluginManifest, PluginOperation } from '../v1/schema-types.ts';
import { hasDynamicImport } from './module-loading.ts';

export type HostScripts = { primitives: string; shims: string[] };

export type EntryLookup = (id: string) => string | null;

export type ScriptHost = {
  register: (manifest: Pick<PluginManifest, 'id' | 'api'>, script: string) => void;
  dispatch: (pluginId: string, operation: PluginOperation, inputJson: string, seed: number, locale?: string) => string;
  hasHook: (pluginId: string, hook: PluginOperation) => boolean;
  hostApi: (major: number, seed?: number, locale?: string) => HostApiV1;
};

type HostExports = {
  register: (manifest: Pick<PluginManifest, 'id' | 'api'>, factory: (...parameters: unknown[]) => void) => void;
  dispatch: ScriptHost['dispatch'];
  hasHook: ScriptHost['hasHook'];
  shims: Record<string, { host: HostApiV1 } | undefined>;
  primitives: { reset: (seed: number, locale?: string) => void };
};

// Why: the plugin worker blocks the global Function before it loads a plugin.
const NativeFunction = Function;

export const pluginParameters = ['definePlugin', 'host', 'Math', 'Date'];

// Why: a loaded plugin can replace the array iterator, so register must not spread the parameters.
const pluginParameterList = pluginParameters.join(', ');

export function createScriptHost(scripts: HostScripts, getEntry: EntryLookup): ScriptHost {
  const body = [
    scripts.primitives,
    ...scripts.shims,
    'return { register: __register, dispatch: __dispatch, hasHook: __hasHook, shims: __shims, primitives: __primitives };',
  ].join('\n;\n');
  const exports = new NativeFunction('__hostGetEntry', body)(getEntry) as HostExports;

  return {
    register: (manifest, script) => {
      if (hasDynamicImport(script)) {
        throw new Error(`INVALID_PLUGIN: plugin ${manifest.id} must not load modules with import().`);
      }
      exports.register(manifest, new NativeFunction(pluginParameterList, script) as (...parameters: unknown[]) => void);
    },
    dispatch: (pluginId, operation, inputJson, seed, locale) =>
      exports.dispatch(pluginId, operation, inputJson, seed, locale ?? 'en'),
    hasHook: (pluginId, hook) => exports.hasHook(pluginId, hook),
    hostApi: (major, seed = 0, locale = 'en') => {
      const shim = exports.shims[String(major)];
      if (!shim) {
        throw new Error(`UNSUPPORTED_API: no shim for host API ${major}.`);
      }
      exports.primitives.reset(seed, locale);
      return shim.host;
    },
  };
}
