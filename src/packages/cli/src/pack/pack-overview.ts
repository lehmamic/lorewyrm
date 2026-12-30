import {
  completeEntries,
  type ContentPack,
  type Entry,
  type EntryFilter,
  isMissingPart,
  matchesFilter,
  type PluginPack,
} from '@lorewyrm/plugin-api';

export type FieldOverview = Record<State, string[]> & { field: string };

export type PackOverview = {
  packId: string;
  version: string;
  entries: number;
  fields: FieldOverview[];
  lostTags: { entryId: string; tag: string }[];
  omitsWithoutEffect: { entryId: string; field: string }[];
};

export type ComparedPlugin = {
  pack: Pick<PluginPack, 'entries' | 'workflows'>;
  srd: readonly Entry[];
};

type Kind = 'whole' | 'forms' | 'keys' | 'texts' | 'of the pack alone';

const kinds: Record<keyof Entry, Kind> = {
  id: 'of the pack alone',
  type: 'of the pack alone',
  replaces: 'of the pack alone',
  unlisted: 'of the pack alone',
  sources: 'of the pack alone',
  variants: 'of the pack alone',
  untranslated: 'of the pack alone',
  omits: 'of the pack alone',
  schemaVersion: 'of the pack alone',
  name: 'texts',
  description: 'texts',
  summary: 'texts',
  wordForms: 'forms',
  listForms: 'forms',
  data: 'keys',
  image: 'whole',
  tags: 'whole',
  choices: 'whole',
  grants: 'whole',
  rolls: 'whole',
  progression: 'whole',
  prerequisites: 'whole',
  params: 'whole',
  capacity: 'whole',
  contents: 'whole',
  rollTable: 'whole',
};

const byText = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);

function fieldsOf(entry: Entry): string[] {
  return (Object.entries(kinds) as [keyof Entry, Kind][]).flatMap(([field, kind]) => {
    const value = entry[field];
    const filled = (isFilled: (item: unknown) => boolean) =>
      Object.entries((value ?? {}) as Record<string, unknown>).filter(([, item]) => isFilled(item));
    switch (kind) {
      case 'whole':
        return isMissingPart(value) ? [] : [field];
      case 'forms':
        return filled((item) => !isMissingPart(item)).length > 0 ? [field] : [];
      case 'keys':
        return filled((item) => !isMissingPart(item)).map(([key]) => `${field}.${key}`);
      case 'texts':
        return filled((item) => (item as string).trim() !== '').map(([language]) => `${field}.${language}`);
      case 'of the pack alone':
        return [];
    }
  });
}

function inSource(entry: Entry, source: string | undefined): Entry {
  const variant = entry.variants?.find((item) => item.source === source);
  if (!variant) {
    return entry;
  }
  const { name = entry.name, description, summary, wordForms, listForms } = variant;
  return { ...entry, name, description, summary, wordForms, listForms };
}

const covers = (omit: string, field: string) => omit === field || (!omit.includes('.') && field.startsWith(`${omit}.`));

const states = ['overridden', 'omitted', 'fromPlugin'] as const;
type State = (typeof states)[number];
type Composition = Record<State, string[]> & { entry: Entry };

function compose(entry: Entry, srd: Entry | undefined, books: ReadonlySet<string>): Composition {
  const sources = [...(entry.sources ?? []), ...(entry.variants ?? [])].map(({ source }) => source);
  const fields = srd ? fieldsOf(inSource(srd, srd.sources?.[0]?.source)) : [];
  const found = [...new Set(sources)]
    .filter((source) => books.has(source))
    .flatMap((source) => {
      const own = new Set(fieldsOf(inSource(entry, source)));
      return fields.map((field) => {
        const isOmitted = (entry.omits ?? []).some((omit) => covers(omit, field));
        const state: State = own.has(field) ? 'overridden' : isOmitted ? 'omitted' : 'fromPlugin';
        return { field, state };
      });
    });
  const inState = (state: State) => [
    ...new Set(found.filter((item) => item.state === state).map(({ field }) => field)),
  ];
  return { entry, overridden: inState('overridden'), omitted: inState('omitted'), fromPlugin: inState('fromPlugin') };
}

function omitsWithoutEffect({ entry, omitted }: Composition): string[] {
  const omits = entry.omits ?? [];
  return omits.filter(
    (omit) =>
      !omitted.some((field) => covers(omit, field)) || omits.some((wider) => wider !== omit && covers(wider, omit)),
  );
}

function filterOf(filter: unknown): EntryFilter[] {
  // Why: the data of an entry is free, so what looks like a filter there may be none.
  const isFilter =
    typeof filter === 'object' &&
    filter !== null &&
    !Array.isArray(filter) &&
    Object.values(filter).every(
      (condition) => Array.isArray(condition) && condition.every((item) => typeof item === 'string'),
    );
  return isFilter ? [filter as EntryFilter] : [];
}

function pickFilters(value: unknown): EntryFilter[] {
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  const owner = value as Record<string, unknown>;
  return [
    ...(!Array.isArray(value) && owner['type'] === 'pick' ? filterOf(owner['from']) : []),
    ...Object.values(owner).flatMap(pickFilters),
  ];
}

function lostTagsOf(entry: Entry, tagsOfPlugin: readonly string[], filters: readonly EntryFilter[]): string[] {
  const own = entry.tags ?? [];
  const lost = tagsOfPlugin.filter((tag) => !own.includes(tag));
  if (lost.length === 0) {
    return [];
  }
  const before: Entry = { ...entry, tags: [...tagsOfPlugin] };
  const needed = new Set(
    filters
      .filter((filter) => matchesFilter(before, filter) && !matchesFilter(entry, filter))
      .flatMap(({ tags = [], anyTags = [] }) => [
        ...tags,
        ...(anyTags.some((tag) => own.includes(tag)) ? [] : anyTags),
      ]),
  );
  return lost.filter((tag) => needed.has(tag)).sort(byText);
}

export function packOverview(
  { manifest, entries }: Pick<ContentPack, 'manifest' | 'entries'>,
  { pack, srd }: ComparedPlugin,
): PackOverview {
  const books = new Set(manifest.sources.filter(({ kind }) => kind === 'book').map(({ id }) => id));
  const isOfBook = (entry: Entry) =>
    [...(entry.sources ?? []), ...(entry.variants ?? [])].some(({ source }) => books.has(source));
  const srdById = new Map([...srd].reverse().map((entry) => [entry.id, entry]));
  const compositions = entries
    .map((entry) => compose(entry, srdById.get(entry.id), books))
    .sort((left, right) => byText(left.entry.id, right.entry.id));

  const ofPlugin = new Map([...pack.entries, ...srdById.values()].map((entry) => [entry.id, entry]));
  const shown = completeEntries({ entries, sources: manifest.sources }, srd).filter(
    (entry) => isOfBook(entry) || !srdById.has(entry.id),
  );
  const together = new Map([...ofPlugin, ...shown.map((entry) => [entry.id, entry] as const)]);
  const steps = (pack.workflows ?? []).flatMap((workflow) => workflow.steps);
  const filters = [
    ...pickFilters(pack.workflows),
    ...steps.flatMap((step) => filterOf(step.entries)),
    ...[...together.values()].flatMap(pickFilters),
  ].filter(({ tags, anyTags }) => tags || anyTags);
  const withoutTags = new Set(
    compositions.filter(({ omitted }) => omitted.includes('tags')).map(({ entry }) => entry.id),
  );

  const fields = new Map<string, FieldOverview>();
  for (const composition of compositions) {
    for (const state of states) {
      for (const field of composition[state]) {
        const overview = fields.get(field) ?? { field, overridden: [], omitted: [], fromPlugin: [] };
        overview[state].push(composition.entry.id);
        fields.set(field, overview);
      }
    }
  }
  return {
    packId: manifest.id,
    version: manifest.version,
    entries: compositions.filter(({ entry }) => srdById.has(entry.id) && isOfBook(entry)).length,
    fields: [...fields.values()].sort((left, right) => byText(left.field, right.field)),
    lostTags: shown
      .filter((entry) => !withoutTags.has(entry.id))
      .sort((left, right) => byText(left.id, right.id))
      .flatMap((entry) =>
        lostTagsOf(entry, ofPlugin.get(entry.id)?.tags ?? [], filters).map((tag) => ({ entryId: entry.id, tag })),
      ),
    omitsWithoutEffect: compositions.flatMap((composition) =>
      omitsWithoutEffect(composition)
        .sort(byText)
        .map((field) => ({ entryId: composition.entry.id, field })),
    ),
  };
}
