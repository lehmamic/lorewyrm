import type { ArticleCategory, NpcTexts } from './import-api.ts';
import { campaignsPath, normalizeText } from './source-article.ts';

export type NpcDoc = {
  id: string;
  file?: string;
  role?: string;
  group?: string;
  groupRef?: string | null;
  location?: string;
  locationRef?: string | null;
  appearance?: string;
  background?: string;
  motivation?: string;
  relations?: string;
  rumors?: string;
  secret?: string;
  statblock?: string | null;
  statblockText?: string;
  loot?: string[] | string;
  open?: { text: string; done: boolean }[];
  phase?: string | null;
  relationIds?: string[];
};

export type SourcePlace = { key: string | null; name: string | null };

export type SourceNpc = {
  role: string | null;
  group: SourcePlace;
  location: SourcePlace;
  texts: NpcTexts;
  statblock: string | null;
  loot: string[];
};

export const npcKeyPrefix = 'npc:';

export const npcFieldTargets = {
  role: ['PROFESSION', 'TITLE'],
  affiliation: ['ORGANISATION', 'MILITARY', 'FORMATION', 'RELIGION'],
  residence: ['SETTLEMENT', 'BUILDING', 'GEOGRAPHY', 'COUNTRY'],
} as const satisfies Record<string, readonly ArticleCategory[]>;

const prototypeId = /^([a-z][a-z-]*):(\S+)$/;
const compendiumId = /^[a-z0-9]+(-[a-z0-9]+)*(:[a-z0-9]+(-[a-z0-9]+)*){2}$/;
const compendiumIdMaxLength = 200;

export function toSourceNpc(doc: NpcDoc): SourceNpc {
  return {
    role: normalizeText(doc.role),
    group: { key: toSourceKey(doc.groupRef), name: normalizeText(doc.group) },
    location: { key: toSourceKey(doc.locationRef), name: normalizeText(doc.location) },
    texts: {
      appearance: normalizeText(doc.appearance),
      background: normalizeText(doc.background),
      motivation: normalizeText(doc.motivation),
      relationships: normalizeText(doc.relations),
      rumours: normalizeText(doc.rumors),
      secret: secretOf(doc),
    },
    statblock: doc.statblock || null,
    loot: lootOf(doc.loot),
  };
}

export function npcPath({ file, phase }: NpcDoc): string {
  const folder = phase?.startsWith('phase:') ? `${phase.slice('phase:'.length)}/` : '';
  return campaignsPath + (file ?? `${folder}npcs.md`);
}

export function toCompendiumId(ruleSystemId: string | null, value: string): string | null {
  const parts = prototypeId.exec(value);
  if (!parts || !ruleSystemId) {
    return null;
  }
  const id = `${ruleSystemId}:${parts[1]}:${kebabCase(parts[2]!)}`;
  return id.length <= compendiumIdMaxLength && compendiumId.test(id) ? id : null;
}

function toSourceKey(reference: string | null | undefined): string | null {
  return reference?.replace(/^world:/, 'world/') || null;
}

function kebabCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

function secretOf({ secret, statblock, statblockText, open }: NpcDoc): string | null {
  const points = (open ?? []).map((point) => `- [${point.done ? 'x' : ' '}] ${point.text}`).join('\n');
  const text = normalizeText(statblockText);
  const parts = [
    normalizeText(secret),
    text && !isNameOf(statblock, text) ? `**Statblock:** ${text}` : null,
    points ? `## Offen\n\n${points}` : null,
  ];
  return parts.filter(Boolean).join('\n\n') || null;
}

function isNameOf(statblock: string | null | undefined, text: string): boolean {
  const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  return plain(statblock?.split(':')[1] ?? '') === plain(text);
}

function lootOf(loot: string[] | string | undefined): string[] {
  const items = Array.isArray(loot) ? loot : splitLoot(loot ?? '');
  return items.map((item) => item.trim()).filter(Boolean);
}

function splitLoot(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if ('([{'.includes(char)) {
      depth += 1;
    } else if (')]}'.includes(char)) {
      depth = Math.max(0, depth - 1);
    } else if (char === ',' && depth === 0 && !/^\d,\d/.test(text.slice(Math.max(0, index - 1), index + 2))) {
      items.push(text.slice(start, index));
      start = index + 1;
    }
  }
  return [...items, text.slice(start)];
}
