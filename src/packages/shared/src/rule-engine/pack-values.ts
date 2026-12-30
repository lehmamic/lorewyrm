import type { PluginPack } from '@lorewyrm/plugin-api';

export type PackValues = NonNullable<PluginPack['values']>;

const named = new WeakMap<PluginPack, Map<string, PluginPack>>();

// Why: a pack of content only names values, the plugin's own definition of a key always wins.
export function withPackValues(pack: PluginPack, values: PackValues): PluginPack {
  return Object.keys(values).every((key) => pack.values?.[key])
    ? pack
    : { ...pack, values: { ...values, ...pack.values } };
}

// The same pack for the same names, so that the rules see one object.
export function packWithValuesOf(pack: PluginPack, values: string | undefined): PluginPack {
  if (values === undefined) {
    return pack;
  }
  const known = named.get(pack) ?? new Map<string, PluginPack>();
  named.set(pack, known);
  const found = known.get(values) ?? withPackValues(pack, JSON.parse(values) as PackValues);
  known.set(values, found);
  return found;
}
