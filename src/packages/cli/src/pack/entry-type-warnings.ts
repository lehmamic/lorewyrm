import type { Entry, EntryTypeDefinition, PluginManifest, PluginPack } from '@lorewyrm/plugin-api';

const namedTypes = 5;

type Named = { manifest: Pick<PluginManifest, 'languages'>; pack: Pick<PluginPack, 'entryTypes'> };

function listed(items: readonly string[]): string {
  const more = items.length > namedTypes ? ', …' : '';
  return `${items.slice(0, namedTypes).join(', ')}${more}`;
}

function counted(items: readonly string[]): string {
  return items.length === 1 ? '1 entry type has' : `${items.length} entry types have`;
}

function missingTexts({ type, name, plural }: EntryTypeDefinition, languages: readonly string[]): string[] {
  const missing = languages.filter((language) =>
    [name, plural].some((text) => !(text as Record<string, string>)[language]),
  );
  return missing.length === 0 ? [] : [`${type}: ${missing.join(' and ')}`];
}

export function entryTypeWarnings({ manifest, pack }: Named, entries: readonly Entry[]): string[] {
  const declared = pack.entryTypes ?? [];
  const names = new Set(declared.map(({ type }) => type));
  const unnamed = [...new Set(entries.map(({ type }) => type))].filter((type) => !names.has(type)).sort();
  const untranslated = declared.flatMap((definition) => missingTexts(definition, manifest.languages));

  return [
    ...(unnamed.length === 0
      ? []
      : [
          `Warning: ${counted(unnamed)} no name (${listed(unnamed)}). The app shows its own name for the type or the id. Name it in entryTypes of the pack.json of the plugin.`,
        ]),
    ...(untranslated.length === 0
      ? []
      : [
          `Warning: ${counted(untranslated)} no name or plural in a language of the plugin (${listed(untranslated)}). The app shows the English text.`,
        ]),
  ];
}
