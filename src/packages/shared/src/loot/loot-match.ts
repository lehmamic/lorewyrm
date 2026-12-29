import { LinkKind } from '../links/link-kind';
import { endings } from '../links/link-matcher';
import type { LinkTarget } from '../links/link-target';
import { maxCount } from './loot-item';

export type LootMatch = { count: number; targets: LinkTarget[] };

export type LootMatcher = (text: string) => LootMatch;

type NameLookup = Map<string, Set<LinkTarget>>;

const readings = [/^()(.+)$/, /^(\d+)\s+(.+)$/, /^(\d+)\s*[x×]\s*(.+)$/];

function normalised(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim().replaceAll('’', "'").toLowerCase();
}

function addTo(lookup: NameLookup, name: string | null | undefined, target: LinkTarget) {
  const key = normalised(name ?? '');
  if (key) {
    lookup.set(key, (lookup.get(key) ?? new Set()).add(target));
  }
}

// The whole text is the name, so no minimum length and no stop words as in running text.
export function createLootMatcher(targets: readonly LinkTarget[], types: readonly string[]): LootMatcher {
  const names: NameLookup = new Map();
  const wordForms: NameLookup = new Map();

  for (const target of targets) {
    if (target.kind === LinkKind.Compendium && types.includes(target.category ?? '')) {
      addTo(names, target.name, target);
      for (const { name, wordForms: forms = [] } of target.texts ?? []) {
        addTo(names, name, target);
        forms.forEach((form) => addTo(wordForms, form, target));
      }
    }
  }

  const foundIn = (lookups: readonly NameLookup[], words: readonly string[]) => [
    ...new Set(lookups.flatMap((lookup) => words.flatMap((word) => [...(lookup.get(word) ?? [])]))),
  ];

  const find = (word: string): LinkTarget[] => {
    const stems = endings
      .filter((ending) => ending !== '' && word.endsWith(ending))
      .map((ending) => word.slice(0, -ending.length));
    const tiers = [
      () => foundIn([names], [word]),
      () => foundIn([wordForms], [word]),
      () => foundIn([names, wordForms], stems),
    ];

    for (const tier of tiers) {
      const found = tier();
      if (found.length > 0) {
        return found;
      }
    }
    return [];
  };

  return (text) => {
    const entered = normalised(text);

    for (const reading of readings) {
      const [, amount, name] = reading.exec(entered) ?? [];
      const found = name ? find(name) : [];
      if (found.length > 0) {
        const count = amount ? Number(amount) : 1;
        return count >= 1 && count <= maxCount ? { count, targets: found } : { count: 1, targets: [] };
      }
    }
    return { count: 1, targets: [] };
  };
}
