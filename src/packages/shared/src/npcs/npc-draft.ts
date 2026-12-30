import { ArticleCategory } from '../articles/article-category';
import type { ArticleData } from '../articles/article-data';
import { type LootItem, lootItemsOf } from '../loot/loot-item';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import { npcSecretFields, type NpcTextField, npcTextFields } from './npc-text-field';

export type NpcData = NonNullable<ArticleData['npc']>;

export type NpcStatblockChoice = { kind: StatblockSourceKind; id: string; name: string | null };

export type NpcTextValues = Record<NpcTextField, string>;

export type NpcDraft = {
  statblock: NpcStatblockChoice | null;
  loot: LootItem[];
};

export function statblockChoiceOf({ statblock }: Pick<NpcData, 'statblock'>): NpcStatblockChoice | null {
  if (statblock?.entryId) {
    return { kind: StatblockSourceKind.Entry, id: statblock.entryId, name: null };
  }
  if (statblock?.characterId) {
    const name = statblock.character?.name ?? null;
    return { kind: StatblockSourceKind.Character, id: statblock.characterId, name };
  }
  return statblock?.statblockId ? { kind: StatblockSourceKind.Statblock, id: statblock.statblockId, name: null } : null;
}

export function lootOf({ loot }: NpcData): LootItem[] {
  return lootItemsOf(loot ?? []);
}

export function entryIdsOf({ statblock, loot }: NpcDraft): string[] {
  const ids = loot.flatMap(({ entryId }) => entryId ?? []);
  return [...new Set(statblock?.kind === StatblockSourceKind.Entry ? [statblock.id, ...ids] : ids)].sort();
}

const allTextFields = [...npcTextFields, ...npcSecretFields];

export function npcTextsOf(npc: Partial<Record<NpcTextField, string | null | undefined>> | null | undefined) {
  return Object.fromEntries(allTextFields.map((field) => [field, npc?.[field] ?? ''])) as NpcTextValues;
}

export function emptyNpcTexts(): NpcTextValues {
  return npcTextsOf(null);
}

export function npcDraftOf(npc: NpcData): NpcDraft {
  return { statblock: statblockChoiceOf(npc), loot: lootOf(npc) };
}

export function newNpcDraft(): NpcDraft {
  return { statblock: null, loot: [] };
}

export function statblockInputOf(statblock: NpcStatblockChoice | null) {
  return (
    statblock && {
      entryId: statblock.kind === StatblockSourceKind.Entry ? statblock.id : null,
      statblockId: statblock.kind === StatblockSourceKind.Statblock ? statblock.id : null,
      characterId: statblock.kind === StatblockSourceKind.Character ? statblock.id : null,
    }
  );
}

export function npcTextsInputOf(texts: NpcTextValues) {
  return Object.fromEntries(allTextFields.map((field) => [field, texts[field].trim() || null])) as Record<
    NpcTextField,
    string | null
  >;
}

export function npcInputOf(draft: NpcDraft, texts: NpcTextValues) {
  return {
    ...npcTextsInputOf(texts),
    statblock: statblockInputOf(draft.statblock),
    loot: draft.loot.map(({ entryId, text, count }) => ({ entryId, text, count })),
  };
}

export function isPerson(category: string): boolean {
  return category === ArticleCategory.Person;
}
