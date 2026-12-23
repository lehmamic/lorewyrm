import type { Entry, LocalizedText, PluginPack } from './v1/schema-types.ts';

export type EntryRarity = { level: number; name: LocalizedText };

export function rarityOf(pack: Pick<PluginPack, 'rarity'>, entry: Pick<Entry, 'data'>): EntryRarity | null {
  const { rarity } = pack;
  if (!rarity) {
    return null;
  }
  const value = entry.data?.[rarity.key];
  const known = (Array.isArray(value) ? value : [value]).flatMap((candidate) =>
    typeof candidate === 'string' && Object.hasOwn(rarity.values, candidate) ? [rarity.values[candidate]] : [],
  );
  return known.reduce<EntryRarity | null>(
    (lowest, candidate) => (lowest && lowest.level <= candidate.level ? lowest : candidate),
    null,
  );
}
