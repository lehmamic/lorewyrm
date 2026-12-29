import { type Entry, isMissingPart, type PluginManifest, type PluginPack } from '@lorewyrm/plugin-api';

import { connectionProblem } from '../connection-problem.ts';
import { accessTokenSource } from '../sign-in/access-token.ts';
import { hasRealmRole } from '../sign-in/realm-roles.ts';
import { type UploadTarget, uploadTarget } from '../upload/upload-target.ts';
import { hasBookContent, type InspectedPackage, type PackagePart, textsOf } from './inspected-package.ts';

type InstalledPlugin = { systemId: string; version: string };
type InstalledPack = { id: string; systemId: string; version: string };
type PluginHost = { plugins: InstalledPlugin[]; packs?: InstalledPack[] };

type ServedEntry = {
  id: string;
  type: string;
  packId: string;
  name: string;
  description: string | null;
  language: string;
  summary: string | null;
  summaryLanguage: string | null;
  restricted: boolean;
  removed: boolean;
  sources: { source: string; page: number | null }[];
  tags: string[];
  schemaVersion: number;
  completion: { parts: string[] } | null;
} & Record<(typeof jsonFields)[number], string | null>;

type EntryPage = {
  compendiumEntries: { nodes: ServedEntry[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } | null;
};

export type InstalledComparison = { before: InspectedPackage; after: InspectedPackage; label: string; notes: string[] };

const jsonFields = [
  'data',
  'choices',
  'grants',
  'rolls',
  'progression',
  'prerequisites',
  'params',
  'capacity',
] as const;

const entriesQuery = `query InspectEntries($systemId: String!, $locale: String!, $after: String) {
  compendiumEntries(systemId: $systemId, locale: $locale, first: 200, after: $after) {
    nodes {
      id type packId name description language summary summaryLanguage restricted removed sources { source page } tags schemaVersion
      completion { parts }
      ${jsonFields.join(' ')}
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

const pluginQuery = `query InspectPlugin($systemId: String!, $version: String!) {
  rulePlugin(systemId: $systemId, version: $version) { manifest pack }
}`;

const targetPattern = /^(local|production)(?:@(.+))?$/;

export function installedTarget(value: string): { target: string; version?: string } | null {
  const match = targetPattern.exec(value);
  return match ? { target: match[1]!, version: match[2] } : null;
}

export async function compareWithInstalled(
  inspected: InspectedPackage,
  { target: targetName, version }: { target: string; version?: string },
  environment: NodeJS.ProcessEnv = process.env,
): Promise<InstalledComparison> {
  const target = uploadTarget(targetName, environment);
  const accessToken = await accessTokenSource(target.issuer, environment)();
  if (hasBookContent(inspected) && !hasRealmRole(accessToken, ['administrator'])) {
    throw new Error(
      `Only accounts with the realm role "administrator" in ${target.issuer} can read every book, so ${inspected.id} cannot be compared.`,
    );
  }

  const server = createServer(target, accessToken);
  const host = await server.host();
  return inspected.plugin
    ? comparePlugin(inspected, targetName, version, host, server)
    : comparePack(inspected, targetName, version, host, server);
}

async function comparePlugin(
  inspected: InspectedPackage,
  targetName: string,
  wanted: string | undefined,
  host: PluginHost,
  server: Server,
): Promise<InstalledComparison> {
  const installed = host.plugins.filter(({ systemId }) => systemId === inspected.id).map((plugin) => plugin.version);
  const version = wanted ?? highestStable(installed);
  if (!version || !installed.includes(version)) {
    throw new Error(
      `${inspected.id} ${wanted ?? ''}`.trim() +
        ` is not installed on ${targetName}. Installed: ${installed.join(', ') || 'no version'}.`,
    );
  }
  const { manifest, pack } = await server.plugin(inspected.id, version);
  const [own, ...packs] = inspected.parts;
  const label = `${targetName}, ${inspected.id} ${version}`;
  return {
    label,
    before: {
      ...inspected,
      version,
      parts: [{ ...own!, version, languages: manifest.languages, entries: pack.entries }],
      problems: [],
      plugin: { pack, golden: [], compendium: [] },
    },
    after: { ...inspected, parts: [own!] },
    notes:
      packs.length > 0
        ? [`Not compared, they are installed as content packs: ${packs.map((pack) => pack.id).join(', ')}.`]
        : [],
  };
}

async function comparePack(
  inspected: InspectedPackage,
  targetName: string,
  wanted: string | undefined,
  host: PluginHost,
  server: Server,
): Promise<InstalledComparison> {
  if (!host.packs) {
    throw new Error(
      `The account may not list the content packs of ${targetName}. It needs the realm role "administrator".`,
    );
  }
  const installed = host.packs.find((pack) => pack.id === inspected.id);
  if (!installed) {
    throw new Error(`The content pack ${inspected.id} is not installed on ${targetName}.`);
  }
  if (wanted && wanted !== installed.version) {
    throw new Error(`${targetName} has only version ${installed.version} of ${inspected.id}, not ${wanted}.`);
  }

  const part = inspected.parts[0]!;
  const entries = await server.entries(inspected.system, part);
  const served = (list: Entry[]): PackagePart => ({ ...part, entries: list, books: [] });
  return {
    label: `${targetName}, ${inspected.id} ${installed.version}`,
    before: { ...inspected, version: installed.version, parts: [served(entries)], problems: [] },
    after: { ...inspected, parts: [served(part.entries.map((entry) => asServed(entry, part)))] },
    notes: [
      'The server does not return untranslated, variants, word forms, images and book text, so they are not compared.',
      `Only the languages of the inspected package are compared (${part.languages.join(', ')}), others on the server are not.`,
    ],
  };
}

type Server = {
  host: () => Promise<PluginHost>;
  plugin: (systemId: string, version: string) => Promise<{ manifest: PluginManifest; pack: PluginPack }>;
  entries: (systemId: string, part: PackagePart) => Promise<Entry[]>;
};

function createServer({ apiUrl }: UploadTarget, accessToken: string): Server {
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(new URL(path, apiUrl), { ...init, headers, redirect: 'error' });
    } catch (error) {
      throw new Error(`The connection to ${apiUrl} failed (${connectionProblem(error)}).`, { cause: error });
    }
    if (response.status === 401) {
      throw new Error('The server did not accept the sign-in (401).');
    }
    try {
      return (await response.json()) as T;
    } catch (error) {
      throw new Error(`${apiUrl}${path} did not answer as expected (${response.status}).`, { cause: error });
    }
  }

  async function query<T>(text: string, variables: Record<string, unknown>): Promise<T> {
    const { data, errors } = await request<{ data?: T | null; errors?: { message: string }[] }>('/graphql', {
      method: 'POST',
      body: JSON.stringify({ query: text, variables }),
    });
    if (errors?.length || !data) {
      throw new Error(`The server rejected the request: ${(errors ?? []).map(({ message }) => message).join(' ')}`);
    }
    return data;
  }

  async function served(systemId: string, packId: string, locale: string): Promise<ServedEntry[]> {
    const found: ServedEntry[] = [];
    let after: string | null = null;
    do {
      const page: EntryPage = await query<EntryPage>(entriesQuery, { systemId, locale, after });
      if (!page.compendiumEntries) {
        throw new Error('The server returned no compendium entries.');
      }
      const { nodes, pageInfo } = page.compendiumEntries;
      found.push(...nodes.filter((entry) => entry.packId === packId && !entry.removed));
      after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
    } while (after);

    if (found.some((entry) => entry.restricted)) {
      throw new Error(`The account may not read every entry of ${packId}. It needs the realm role "administrator".`);
    }
    return found;
  }

  return {
    host: async () => {
      const host = await request<Partial<PluginHost>>('/api/plugin-host');
      if (!Array.isArray(host.plugins)) {
        throw new Error(`${apiUrl} does not say what is installed. Is the server up to date?`);
      }
      return { plugins: host.plugins, packs: host.packs };
    },
    plugin: async (systemId, version) => {
      const { rulePlugin } = await query<{ rulePlugin: { manifest: string; pack: string } | null }>(pluginQuery, {
        systemId,
        version,
      });
      if (!rulePlugin) {
        throw new Error(`The server does not return ${systemId} ${version}.`);
      }
      return {
        manifest: JSON.parse(rulePlugin.manifest) as PluginManifest,
        pack: JSON.parse(rulePlugin.pack) as PluginPack,
      };
    },
    entries: async (systemId, { id: packId, languages, originalLanguage }) => {
      const entries = new Map<string, Entry>();
      const original = new Map((await served(systemId, packId, originalLanguage)).map((item) => [item.id, item]));
      for (const language of languages) {
        const items = language === originalLanguage ? original.values() : await served(systemId, packId, language);
        for (const item of items) {
          const text = withoutSrdText(item, language, original.get(item.id));
          entries.set(item.id, withText(entries.get(item.id) ?? toEntry(item), text, language));
        }
      }
      return [...entries.values()];
    },
  };
}

// Why: the server fills what a book lacks from the SRD, but only the pack itself is compared.
function withoutSrdText(item: ServedEntry, language: string, original: ServedEntry | undefined): TextIn {
  const isFromSrd = (part: string) =>
    [language, language.split('-')[0]!].some((candidate) => item.completion?.parts.includes(`${part}.${candidate}`));
  const own = original && original !== item ? withoutSrdText(original, original.language, undefined) : undefined;
  return {
    name: isFromSrd('name') ? (own?.name ?? item.name) : item.name,
    ...(isFromSrd('description')
      ? { description: own?.description ?? null, language: own?.language ?? item.language }
      : { description: item.description, language: item.language }),
    ...(isFromSrd('summary')
      ? { summary: own?.summary ?? null, summaryLanguage: own?.summaryLanguage ?? null }
      : { summary: item.summary, summaryLanguage: item.summaryLanguage }),
  };
}

function ownRules(item: ServedEntry): Partial<Entry> {
  const srd = new Set(item.completion?.parts);
  const rules = jsonFields.flatMap((field) =>
    item[field] && !srd.has(field) ? [[field, JSON.parse(item[field]) as unknown]] : [],
  );
  const { data = {}, ...others } = Object.fromEntries(rules) as Partial<Entry>;
  const ownData = Object.fromEntries(Object.entries(data).filter(([key]) => !srd.has(`data.${key}`)));
  return { ...withoutMissing({ ...others, data: withoutMissing(ownData) }), tags: srd.has('tags') ? [] : item.tags };
}

// Why: an empty part of a book says as little as none, and the server may have filled it.
function withoutMissing<T extends object>(parts: T): Partial<T> {
  return Object.fromEntries(Object.entries(parts).filter(([, value]) => !isMissingPart(value))) as Partial<T>;
}

function toEntry(item: ServedEntry): Entry {
  return {
    id: item.id,
    type: item.type,
    name: {},
    schemaVersion: item.schemaVersion,
    sources: item.sources.map(({ source, page }) => (page === null ? { source } : { source, page })),
    ...ownRules(item),
  } as Entry;
}

function withText(entry: Entry, text: TextIn, language: string): Entry {
  const { name, description, language: actual, summary, summaryLanguage } = text;
  return {
    ...entry,
    name: { ...entry.name, [language]: name },
    // Why: the server falls back to another language, which must not count as a translation.
    ...(description ? { description: { ...entry.description, [language]: `${actual}: ${description}` } } : {}),
    ...(summary ? { summary: { ...entry.summary, [language]: `${summaryLanguage}: ${summary}` } } : {}),
  };
}

type TextIn = Pick<ServedEntry, 'name' | 'description' | 'language' | 'summary' | 'summaryLanguage'>;

function resolved(
  texts: Record<string, string>,
  language: string,
  original: string,
): { text: string; language: string } {
  const used = [language, language.split('-')[0]!, original, 'en'].find((item) => texts[item]?.trim());
  const found = used ?? Object.keys(texts).sort()[0] ?? language;
  return { text: texts[found] ?? '', language: found };
}

export function asServed(entry: Entry, { languages, originalLanguage }: PackagePart): Entry {
  const { id, type, tags = [], schemaVersion = 1, sources } = entry;
  const rules = withoutMissing({
    ...Object.fromEntries(jsonFields.map((field) => [field, entry[field]])),
    data: withoutMissing(entry.data ?? {}),
  });
  const base = { id, type, name: {}, tags, schemaVersion, sources, ...rules } as Entry;
  return languages.reduce((result, language) => {
    const name = resolved(textsOf(entry.name), language, originalLanguage);
    const description = entry.description && resolved(textsOf(entry.description), language, originalLanguage);
    const summary = entry.summary && resolved(textsOf(entry.summary), language, originalLanguage);
    return withText(
      result,
      {
        name: name.text,
        description: description?.text ?? null,
        language: (description ?? name).language,
        summary: summary?.text ?? null,
        summaryLanguage: summary?.language ?? null,
      },
      language,
    );
  }, base);
}

function highestStable(versions: string[]): string | undefined {
  const numbers = (version: string) => version.split('.').map(Number);
  return versions
    .filter((version) => /^\d+\.\d+\.\d+$/.test(version))
    .sort((left, right) => {
      const [a, b] = [numbers(left), numbers(right)];
      return a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;
    })
    .at(-1);
}
