import type {
  BookContent,
  ContentPackManifest,
  ContentSource,
  Entry,
  GoldenCase,
  LocalizedText,
  PluginBundle,
  PluginPack,
} from '@lorewyrm/plugin-api';

export const PackageKind = {
  Plugin: 'plugin' as PackageKind,
  ContentPack: 'contentPack' as PackageKind,
};
export type PackageKind = 'plugin' | 'contentPack';

export type PackagePart = {
  kind: PackageKind;
  id: string;
  version: string;
  originalLanguage: string;
  languages: string[];
  sources: ContentSource[];
  entries: Entry[];
  books: BookContent[];
  values?: ContentPackManifest['values'];
};

export type InspectedPackage = {
  kind: PackageKind;
  id: string;
  system: string;
  version: string;
  name: string;
  parts: PackagePart[];
  problems: { entryId?: string; message: string }[];
  plugin?: { pack: PluginPack; golden: GoldenCase[]; compendium: Entry[]; bundle?: PluginBundle };
};

export function entriesOf(inspected: InspectedPackage): Entry[] {
  return inspected.parts.flatMap((part) => part.entries);
}

export function textsOf(text: LocalizedText | undefined): Record<string, string> {
  return (text ?? {}) as Record<string, string>;
}

export function textIn(text: LocalizedText | undefined, language = 'en'): string {
  const texts = textsOf(text);
  return texts[language] ?? texts['en'] ?? Object.values(texts)[0] ?? '';
}

export function nameOf(entry: Entry): string {
  return textIn(entry.name) || entry.id;
}

export function isPluginKnown(inspected: InspectedPackage, context: InspectedPackage[]): boolean {
  return (
    inspected.kind === PackageKind.Plugin ||
    context.some(({ kind, id }) => kind === PackageKind.Plugin && id === inspected.system)
  );
}

export function hasBookContent(inspected: InspectedPackage): boolean {
  return inspected.parts.some((part) => part.sources.some((source) => source.kind === 'book'));
}
