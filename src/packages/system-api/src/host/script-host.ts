import type { HostApiV1 } from '../v1/contract';
import type { PluginManifest, PluginOperation } from '../v1/schema-types';

export type HostScripts = { primitives: string; shims: string[] };

export type EntryLookup = (id: string) => string | null;

export type ScriptHost = {
  register: (manifest: Pick<PluginManifest, 'id' | 'api'>, script: string) => void;
  dispatch: (pluginId: string, operation: PluginOperation, inputJson: string, seed: number, locale?: string) => string;
  hostApi: (major: number, seed?: number, locale?: string) => HostApiV1;
};

type HostExports = {
  register: (manifest: Pick<PluginManifest, 'id' | 'api'>, factory: (...parameters: unknown[]) => void) => void;
  dispatch: ScriptHost['dispatch'];
  shims: Record<string, { host: HostApiV1 } | undefined>;
  primitives: { reset: (seed: number, locale?: string) => void };
};

export const pluginParameters = ['definePlugin', 'host', 'Math', 'Date'];

export function createScriptHost(scripts: HostScripts, getEntry: EntryLookup): ScriptHost {
  const body = [
    scripts.primitives,
    ...scripts.shims,
    'return { register: __register, dispatch: __dispatch, shims: __shims, primitives: __primitives };',
  ].join('\n;\n');
  const exports = new Function('__hostGetEntry', body)(getEntry) as HostExports;

  return {
    register: (manifest, script) =>
      exports.register(manifest, new Function(...pluginParameters, script) as (...parameters: unknown[]) => void),
    dispatch: (pluginId, operation, inputJson, seed, locale) =>
      exports.dispatch(pluginId, operation, inputJson, seed, locale ?? 'en'),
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
