import type { ArticleCategory, ImportApi, LootItem, NpcStatblock } from './import-api.ts';
import { npcFieldTargets, type SourceNpc, type SourcePlace, toCompendiumId } from './npc-source.ts';
import type { SourceArticle, SourceReference } from './source-article.ts';

export type ReferenceCandidate = { key: string | null; id: string | null; name: string; category: ArticleCategory };

export type NpcMapping = {
  api: ImportApi;
  ruleSystemId: string | null;
  campaignId: string | null;
  statblockIds: ReadonlyMap<string, string>;
  scopes: readonly (readonly ReferenceCandidate[])[];
};

const summaryMaxLength = 300;
const lootTextMaxLength = 200;

export async function mapNpcs(
  articles: readonly SourceArticle[],
  mapping: NpcMapping,
): Promise<{ articles: SourceArticle[]; warnings: string[] }> {
  const entries = await knownEntries(articles, mapping);
  const warnings: string[] = [];

  return {
    articles: articles.map((article) =>
      article.npc ? mapNpc(article, article.npc, mapping, entries, warnings) : article,
    ),
    warnings,
  };
}

function mapNpc(
  article: SourceArticle,
  npc: SourceNpc,
  { ruleSystemId, statblockIds, scopes }: NpcMapping,
  entries: ReadonlyMap<string, boolean>,
  warnings: string[],
): SourceArticle {
  const warn = (text: string) => warnings.push(`${article.key}: ${text}`);

  const place = (field: 'affiliation' | 'residence', label: string, source: SourcePlace) => {
    const found = findPlace(source, npcFieldTargets[field], scopes);
    const isWhole = found !== null && (source.name === null || found.name === source.name);
    if (source.name !== null && !isWhole) {
      warn(`"${source.name}" is no article for ${field} and went into the content.`);
    } else if (!found && source.key !== null) {
      warn(`${source.key} was not found for ${field}.`);
    }
    return {
      references: found ? [toReference(field, found)] : [],
      line: source.name !== null && !isWhole ? `**${label}:** ${source.name}` : null,
    };
  };

  const role = npc.role === null ? null : findByName(npc.role, npcFieldTargets.role, scopes);
  const group = place('affiliation', 'Fraktion', npc.group);
  const location = place('residence', 'Ort', npc.location);
  const isRoleLong = npc.role !== null && npc.role.length > summaryMaxLength;
  if (isRoleLong) {
    warn(`The role is longer than ${summaryMaxLength} characters. It was shortened and went into the content in full.`);
  }
  const roleLine = isRoleLong ? `**Rolle:** ${npc.role}` : null;
  const lines = [roleLine, group.line, location.line].filter((line) => line !== null).join('\\\n');

  const statblock = (): NpcStatblock | null => {
    if (npc.statblock === null) {
      return null;
    }
    const statblockId = statblockIds.get(npc.statblock);
    if (statblockId) {
      return { entryId: null, statblockId };
    }
    const entryId = toCompendiumId(ruleSystemId, npc.statblock);
    if (entryId && entries.get(entryId)) {
      return { entryId, statblockId: null };
    }
    warn(
      entryId && entries.has(entryId)
        ? `The stat block ${npc.statblock} is in a book that is locked in this campaign. Unlock it and import again.`
        : `The stat block ${npc.statblock} was not found.`,
    );
    return null;
  };

  const longLoot: string[] = [];
  const loot = npc.loot.map((text): LootItem => {
    const entryId = toCompendiumId(ruleSystemId, text);
    if (entryId && entries.get(entryId)) {
      return { entryId, text: null };
    }
    if (text.length > lootTextMaxLength) {
      warn(
        `A loot text is longer than ${lootTextMaxLength} characters. It was shortened and went into the secret in full.`,
      );
      longLoot.push(`**Loot:** ${text}`);
    }
    return { entryId: null, text: shorten(text, lootTextMaxLength) };
  });

  return {
    ...article,
    ...(isRoleLong ? { summary: shorten(npc.role!, summaryMaxLength) } : {}),
    content: [lines, article.content].filter(Boolean).join('\n\n') || null,
    references: [...(role ? [toReference('role', role)] : []), ...group.references, ...location.references],
    npcDetails: {
      ...npc.texts,
      secret: [npc.texts.secret, ...longLoot].filter(Boolean).join('\n\n') || null,
      statblock: statblock(),
      loot,
    },
  };
}

function shorten(text: string, maxLength: number): string {
  return text.length <= maxLength
    ? text
    : `${text
        .slice(0, maxLength - 1)
        .replace(/\p{Surrogate}$/u, '')
        .trimEnd()}…`;
}

async function knownEntries(
  articles: readonly SourceArticle[],
  { api, campaignId, ruleSystemId, statblockIds }: NpcMapping,
): Promise<ReadonlyMap<string, boolean>> {
  const ids = articles
    .flatMap(({ npc }) => (npc ? [npc.statblock, ...npc.loot] : []))
    .flatMap((value) => (value === null || statblockIds.has(value) ? [] : (toCompendiumId(ruleSystemId, value) ?? [])));
  const entries = ids.length > 0 ? await api.compendiumEntries(campaignId, [...new Set(ids)]) : [];
  return new Map(entries.map(({ id, restricted }) => [id, !restricted]));
}

function findPlace(
  { key, name }: SourcePlace,
  targets: readonly ArticleCategory[],
  scopes: NpcMapping['scopes'],
): ReferenceCandidate | null {
  const byKey = key === null ? undefined : scopes.flat().find((candidate) => candidate.key === key);
  if (byKey && targets.includes(byKey.category)) {
    return byKey;
  }
  if (name === null) {
    return null;
  }
  return findByName(name, targets, scopes) ?? findByName(name.split(',')[0]!.trim(), targets, scopes);
}

function findByName(
  name: string,
  targets: readonly ArticleCategory[],
  scopes: NpcMapping['scopes'],
): ReferenceCandidate | null {
  for (const scope of scopes) {
    const matches = scope.filter((candidate) => candidate.name === name && targets.includes(candidate.category));
    if (matches.length === 1) {
      return matches[0]!;
    }
  }
  return null;
}

function toReference(field: string, { id, key }: ReferenceCandidate): SourceReference {
  return id === null ? { field, targetKey: key } : { field, targetKey: null, targetId: id };
}
