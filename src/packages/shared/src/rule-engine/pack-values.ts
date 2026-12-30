import type { PluginPack } from '@lorewyrm/plugin-api';

export type PackValues = NonNullable<PluginPack['values']>;

const named = new WeakMap<PluginPack, Map<string, PluginPack>>();

// Why: a content pack only names values, a name of the plugin always wins, also one at a field of the sheet.
export function withPackValues(pack: PluginPack, values: PackValues): PluginPack {
  if (Object.keys(values).every((key) => pack.values?.[key])) {
    return pack;
  }
  const fields = pack.sheet?.sections.flatMap((section) => section.fields) ?? [];
  const names = Object.entries(values).map(([key, value]) => {
    const field = fields.find(({ label, bind }) => label && (bind === `values.${key}` || bind === `resources.${key}`));
    return [key, field?.label ? { label: field.label } : value] as const;
  });
  return { ...pack, values: { ...Object.fromEntries(names), ...pack.values } };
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
