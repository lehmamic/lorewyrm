import type { ContentSource, Entry, EntryPart, LocalizedText } from './v1/schema-types.ts';

const ruleParts = [
  'choices',
  'grants',
  'rolls',
  'progression',
  'prerequisites',
  'params',
  'capacity',
  'contents',
  'rollTable',
] as const;

const textParts = ['name', 'description', 'summary'] as const;
const formParts = ['wordForms', 'listForms'] as const;

type Texts = Pick<Partial<Entry>, (typeof textParts)[number] | (typeof formParts)[number]>;

// Images stay out, their files are in the pack of the SRD
export function completeEntries(
  { entries, sources }: { entries: readonly Entry[]; sources: readonly ContentSource[] },
  srdEntries: readonly Entry[],
): Entry[] {
  const books = new Set(sources.filter(({ kind }) => kind === 'book').map(({ id }) => id));
  const srd = new Map([...srdEntries].reverse().map((entry) => [entry.id, entry]));
  return entries.map((entry) => {
    const open = srd.get(entry.id);
    const isOfBook = [...(entry.sources ?? []), ...(entry.variants ?? [])].some(({ source }) => books.has(source));
    return open && isOfBook ? completeEntry(entry, open, books) : entry;
  });
}

function completeEntry(entry: Entry, srd: Entry, books: ReadonlySet<string>): Entry {
  const omits = new Set(entry.omits);
  const srdTexts = textsOf(srd);
  const rules = Object.fromEntries(
    [...ruleParts, 'tags' as const]
      .filter((part) => !omits.has(part) && isMissingPart(entry[part]) && !isMissingPart(srd[part]))
      .map((part) => [part, srd[part]]),
  );
  const variants = entry.variants?.map((variant) =>
    books.has(variant.source)
      ? { ...variant, ...completeTexts({ ...variant, name: variant.name ?? entry.name }, srdTexts, omits) }
      : variant,
  );
  const completed: Entry = {
    ...entry,
    ...rules,
    ...(entry.sources?.some(({ source }) => books.has(source)) && completeTexts(entry, srdTexts, omits)),
    ...(variants && { variants }),
    ...completeData(entry, srd, omits),
  };
  const untranslated = entry.untranslated?.filter((language) => !filled(completed.name)[language]);
  return untranslated ? { ...completed, untranslated } : completed;
}

function textsOf(entry: Entry): Texts {
  const variant = entry.variants?.find(({ source }) => source === entry.sources?.[0]?.source);
  return variant ? { ...variant, name: variant.name ?? entry.name } : entry;
}

function completeTexts(own: Texts, srd: Texts, omits: ReadonlySet<EntryPart>): Partial<Entry> {
  const texts = textParts
    .filter((part) => !omits.has(part) && srd[part])
    .map((part) => {
      const added = Object.entries(filled(srd[part])).filter(([language]) => !omits.has(`${part}.${language}`));
      return [part, { ...Object.fromEntries(added), ...filled(own[part]) }] as const;
    })
    .filter(([, text]) => Object.keys(text).length > 0);
  const forms = formParts
    .filter((part) => !omits.has(part) && hasNoForms(own[part]) && !hasNoForms(srd[part]))
    .map((part) => [part, srd[part]] as const);
  return Object.fromEntries([...texts, ...forms]) as Partial<Entry>;
}

function completeData(entry: Entry, srd: Entry, omits: ReadonlySet<EntryPart>): Pick<Entry, 'data'> {
  const own: Record<string, unknown> = entry.data ?? {};
  const added = Object.entries(srd.data ?? {}).filter(
    ([key, value]) =>
      !omits.has('data') && !omits.has(`data.${key}`) && isMissingPart(own[key]) && !isMissingPart(value),
  );
  return added.length > 0 ? { data: { ...own, ...Object.fromEntries(added) } } : {};
}

function filled(text: LocalizedText | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(text ?? {}).filter(([, value]) => value.trim() !== ''));
}

function hasNoForms(forms: Entry['wordForms'] | Entry['listForms']): boolean {
  return Object.values(forms ?? {}).every((list) => list.length === 0);
}

export function isMissingPart(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'object' && Object.keys(value).length === 0);
}
