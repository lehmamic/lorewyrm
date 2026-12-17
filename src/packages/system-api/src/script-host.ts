import type { PluginManifest, PluginOperation } from './model';

export type HostScripts = { primitives: string; shims: string[] };

export type ScriptHost = {
  register: (manifest: PluginManifest, source: string) => void;
  dispatch: (pluginId: string, operation: PluginOperation, inputJson: string, seed: number) => string;
};

export type EntryLookup = (id: string) => string | null;

type HostExports = {
  register: (manifest: PluginManifest, factory: (...parameters: unknown[]) => void) => void;
  dispatch: ScriptHost['dispatch'];
};

export const pluginParameters = ['definePlugin', 'host', 'Math', 'Date'];

export function createScriptHost(scripts: HostScripts, getEntry: EntryLookup): ScriptHost {
  const body = [scripts.primitives, ...scripts.shims, 'return { register: __register, dispatch: __dispatch };'].join(
    '\n;\n',
  );
  const exports = new Function('__hostGetEntry', body)(getEntry) as HostExports;

  return {
    register: (manifest, source) =>
      exports.register(manifest, new Function(...pluginParameters, source) as (...parameters: unknown[]) => void),
    dispatch: exports.dispatch,
  };
}
