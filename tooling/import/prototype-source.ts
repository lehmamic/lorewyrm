import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { toArticleCategory } from './article-category.ts';
import type { AppearanceColor, ArticleCategory, CampaignDraft, RhythmInput } from './import-api.ts';
import { type NpcDoc, npcPath, toSourceNpc } from './npc-source.ts';
import { campaignsPath, normalizeText, type SourceArticle, type SourceTransition } from './source-article.ts';

type Slot = { weekday: number; time: string; nths?: number[] };

type Series = {
  type: 'weekly' | 'monthly';
  slots?: Slot[];
  weekday?: number;
  nth?: number;
  weekdays?: number[];
  nths?: number[];
  time?: string;
};

type StateCampaign = {
  id: string;
  worldId?: string;
  name: string;
  kind: 'campaign' | 'oneshot';
  pitch?: string;
  ruleset?: string;
  startLevel?: number;
  hue?: number;
  party?: { name?: string; players?: { user: string }[] };
  series?: Series | null;
};

type StateWorld = { id: string; name: string; kind: 'own' | 'published'; description?: string; hue?: number };

type Doc = {
  id: string;
  kind?: string;
  type?: string;
  file?: string;
  campaignId?: string;
  name: { de?: string; en?: string };
  md?: { de?: string };
  category?: string;
  parent?: string | null;
  plot?: string | null;
  order?: number | null;
  next?: { to: string; when?: string }[];
  open?: { text: string; done: boolean }[];
  sb?: Record<string, unknown>;
} & NpcDoc;

type Override = { deleted?: boolean; name?: string; body?: string; fields?: Partial<Doc> };

type State = {
  users?: { id: string; name: string }[];
  worlds?: StateWorld[];
  campaigns?: StateCampaign[];
  items?: Doc[];
  overrides?: Record<string, Override>;
};

export type SourceWorld = { name: string; isOfficial: boolean; description: string | null; color: AppearanceColor };

export type SourceStatblock = { key: string; name: string; notes: string | null; values: Record<string, unknown> };

export type SourceCampaign = {
  id: string;
  ruleSystemName: string;
  draft: Omit<CampaignDraft, 'ruleSystemId'>;
  ruleSystemId: string | null;
  world: SourceWorld | null;
  articles: SourceArticle[];
  statblocks: SourceStatblock[];
  skipped: string[];
  warnings: string[];
};

export type PrototypeSource = { campaigns: SourceCampaign[] };

const conditionMaxLength = 300;
const documentedCampaign = 'camp:wiederkehr';
const defaultRuleSystem = 'D&D 2024';
const ruleSystemIds = new Map([
  [defaultRuleSystem, 'dnd-2024'],
  ['Mausritter', 'mausritter'],
]);

const categoryByType: Record<string, ArticleCategory> = {
  part: 'PLOT',
  quest: 'PLOT',
  plot: 'PLOT',
  scene: 'SCENE',
  place: 'SETTLEMENT',
  note: 'GENERAL',
  overview: 'GENERAL',
  secret: 'GENERAL',
  article: 'GENERAL',
  log: 'SESSION_REPORT',
  cast: 'DOCUMENT',
};

const openPointsHeading = /^#{2,3}\s+(?:Offen|Offene Punkte|Todo|To-do)\s*$/i;

const weekdays = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const monthWeeks = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'LAST'];

const hues: [AppearanceColor, number][] = [
  ['RED', 0],
  ['AMBER', 40],
  ['EMERALD', 158],
  ['TEAL', 175],
  ['SKY', 200],
  ['INDIGO', 239],
  ['VIOLET', 262],
  ['ROSE', 347],
];

export function readPrototype(folder: string, campaignIds: readonly string[]): PrototypeSource {
  const imported = readJson<{ docs: Doc[]; npcs?: Doc[] }>(join(folder, 'data', 'campaign.json'));
  const state = readJson<State>(join(folder, 'workspace', 'state.json'));

  return {
    campaigns: [...new Set(campaignIds)].map((id) => {
      const campaign = state.campaigns?.find((candidate) => candidate.id === id);
      if (!campaign) {
        const known = (state.campaigns ?? []).map((candidate) => candidate.id).join(', ');
        throw new Error(`The prototype has no campaign "${id}". It has: ${known}.`);
      }
      return toSourceCampaign(campaign, [...imported.docs, ...(imported.npcs ?? [])], state);
    }),
  };
}

export function toRhythm(series: Series | null | undefined): RhythmInput {
  if (!series) {
    return { kind: 'BY_ARRANGEMENT', slots: [] };
  }

  const isMonthly = series.type === 'monthly';
  const nths = series.nths ?? [series.nth ?? 1];
  const slots: Slot[] = series.slots?.length
    ? series.slots
    : (series.weekdays ?? [series.weekday ?? 0]).map((weekday) => ({ weekday, time: series.time ?? '19:00', nths }));

  return {
    kind: isMonthly ? 'MONTHLY' : 'WEEKLY',
    slots: slots.map((slot) => ({
      day: weekdays[slot.weekday]!,
      time: `${slot.time.padStart(5, '0')}:00`,
      weeks: isMonthly ? (slot.nths ?? [1]).map((nth) => monthWeeks[nth - 1]!) : [],
    })),
  };
}

export function toAppearanceColor(hue: number | undefined): AppearanceColor {
  if (hue === undefined) {
    return 'INDIGO';
  }
  const distance = (other: number) => Math.min(Math.abs(hue - other), 360 - Math.abs(hue - other));
  return hues.reduce((best, next) => (distance(next[1]) < distance(best[1]) ? next : best))[0];
}

function toSourceCampaign(campaign: StateCampaign, importedDocs: readonly Doc[], state: State): SourceCampaign {
  const world = state.worlds?.find((candidate) => candidate.id === campaign.worldId);
  const userNames = new Map(state.users?.map((user) => [user.id, user.name]));
  const ruleSystemName = campaign.ruleset ?? defaultRuleSystem;
  const docs = campaignDocs(campaign.id, importedDocs, state);

  return {
    id: campaign.id,
    ruleSystemName,
    ruleSystemId: ruleSystemIds.get(ruleSystemName) ?? null,
    world: world
      ? {
          name: world.name.trim(),
          isOfficial: world.kind === 'published',
          description: normalizeText(world.description),
          color: toAppearanceColor(world.hue),
        }
      : null,
    draft: {
      kind: campaign.kind === 'oneshot' ? 'ONE_SHOT' : 'CAMPAIGN',
      name: campaign.name,
      pitch: normalizeText(campaign.pitch),
      startLevel: campaign.startLevel ?? 1,
      party: {
        name: normalizeText(campaign.party?.name),
        plannedPlayers: (campaign.party?.players ?? []).map((player) => userNames.get(player.user) ?? player.user),
      },
      rhythm: toRhythm(campaign.series),
      color: toAppearanceColor(campaign.hue),
    },
    statblocks: docs.filter((doc) => doc.kind === 'statblock').map(toStatblock),
    ...toArticles(docs.filter((doc) => doc.kind !== 'statblock')),
  };
}

function toStatblock(doc: Doc): SourceStatblock {
  return {
    key: doc.id,
    name: (doc.name.de ?? doc.name.en ?? doc.id).trim(),
    notes: normalizeText(doc.md?.de),
    values: doc.sb ?? {},
  };
}

function campaignDocs(campaignId: string, importedDocs: readonly Doc[], state: State): Doc[] {
  const own = (state.items ?? []).filter((item) => item.campaignId === campaignId);
  if (campaignId !== documentedCampaign) {
    return own;
  }

  const importedIds = new Set(importedDocs.map((doc) => doc.id));
  const imported = importedDocs.flatMap((doc) => {
    const override = state.overrides?.[doc.id];
    if (override?.deleted) {
      return [];
    }
    const edited: Doc = { ...doc, ...override?.fields };
    return [
      {
        ...edited,
        name: override?.name ? { de: override.name } : doc.name,
        md: override?.body === undefined ? doc.md : { de: override.body },
        parent: edited.parent === undefined ? (edited.plot ?? arcPlot(doc.id, importedIds)) : edited.parent,
      },
    ];
  });
  return [...imported, ...own];
}

function arcPlot(id: string, known: ReadonlySet<string>): string | null {
  const arc = /^doc:(arc-[^/]+)\/(.+)$/.exec(id);
  const plot = arc && arc[2] !== '01-plot' ? `doc:${arc[1]}/01-plot` : null;
  return plot && known.has(plot) ? plot : null;
}

function toArticles(docs: readonly Doc[]): Pick<SourceCampaign, 'articles' | 'skipped' | 'warnings'> {
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const isNpc = (doc: Doc) => doc.kind === 'npc';
  const categories = new Map(
    docs.flatMap((doc) => {
      const category = isNpc(doc) ? 'PERSON' : doc.kind === 'doc' ? categoryOf(doc) : null;
      return category ? [[doc.id, category] as const] : [];
    }),
  );
  const isArticle = (id: string) => categories.has(id);

  const importedAncestor = (doc: Doc): string | null => {
    const visited = new Set([doc.id]);
    let parent = parentOf(doc);
    while (parent && !isArticle(parent) && !visited.has(parent)) {
      visited.add(parent);
      const next = byId.get(parent);
      parent = next ? parentOf(next) : null;
    }
    return parent && !visited.has(parent) ? parent : null;
  };

  const counts = new Map<string, number>();
  for (const doc of docs.filter((candidate) => !isArticle(candidate.id))) {
    const kind = (doc.kind === 'doc' ? doc.type : doc.kind) ?? 'unknown';
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }

  const warnings: string[] = [];
  const articles = docs
    .filter((doc) => isArticle(doc.id))
    .map((doc): SourceArticle => {
      const category = categories.get(doc.id)!;
      return {
        key: doc.id,
        parentKey: importedAncestor(doc),
        name: doc.name.de ?? doc.name.en ?? doc.id,
        category,
        content: isNpc(doc) ? normalizeText(doc.md?.de) : contentOf(doc),
        references: [],
        ...(category === 'SCENE' ? { transitions: transitionsOf(doc, categories, warnings) } : {}),
        order: doc.order ?? null,
        path: isNpc(doc) ? npcPath(doc) : campaignsPath + (doc.file ?? 'own.md'),
        ...(isNpc(doc) ? npcFieldsOf(doc) : {}),
      };
    });

  return {
    warnings,
    articles: withSceneOrder(articles),
    skipped: [
      ...[...counts].map(([kind, count]) => `${count} of the type "${kind}" (not supported yet)`),
      ...leftOut(docs.filter(isNpc)),
    ],
  };
}

function npcFieldsOf(doc: Doc): Pick<SourceArticle, 'summary' | 'npc'> {
  const npc = toSourceNpc(doc);
  return { npc, ...(npc.role === null ? {} : { summary: npc.role }) };
}

function leftOut(npcs: readonly Doc[]): string[] {
  const fields: [string, number][] = [
    ['phase', npcs.filter((npc) => npc.phase).length],
    ['relationIds', npcs.filter((npc) => npc.relationIds?.length).length],
  ];
  return fields.flatMap(([field, count]) => (count > 0 ? [`"${field}" of ${count} NPCs`] : []));
}

function transitionsOf(
  doc: Doc,
  categories: ReadonlyMap<string, ArticleCategory>,
  warnings: string[],
): SourceTransition[] {
  const transitions = new Map<string, SourceTransition>();

  for (const { to, when } of doc.next ?? []) {
    if (categories.get(to) !== 'SCENE' || to === doc.id) {
      warnings.push(`${doc.id}: The transition to ${to} was left out, it is no other scene of this campaign.`);
      continue;
    }
    const known = transitions.get(to);
    const condition = [known?.condition, normalizeText(when)].filter(Boolean).join(' / ') || null;
    if (known) {
      warnings.push(`${doc.id}: The transitions to ${to} became one.`);
    }
    if (condition && condition.length > conditionMaxLength) {
      warnings.push(`${doc.id}: The condition of the transition to ${to} was cut to ${conditionMaxLength} characters.`);
    }
    transitions.set(to, { targetKey: to, condition: condition?.slice(0, conditionMaxLength).trim() ?? null });
  }
  return [...transitions.values()];
}

function withSceneOrder(articles: readonly SourceArticle[]): SourceArticle[] {
  const last = new Map<string, number>();
  for (const { parentKey, order } of articles) {
    if (parentKey !== null && order !== null) {
      last.set(parentKey, Math.max(order, last.get(parentKey) ?? -1));
    }
  }
  return articles.map((article) => {
    if (article.category !== 'SCENE' || article.order !== null || article.parentKey === null) {
      return article;
    }
    const order = (last.get(article.parentKey) ?? -1) + 1;
    last.set(article.parentKey, order);
    return { ...article, order };
  });
}

function parentOf(doc: Doc): string | null {
  return (doc.parent === undefined ? doc.plot : doc.parent) ?? null;
}

function categoryOf(doc: Doc): ArticleCategory | null {
  if (!doc.category) {
    return categoryByType[doc.type ?? ''] ?? null;
  }
  const category = toArticleCategory(doc.category);
  if (!category) {
    throw new Error(`${doc.id}: the category "${doc.category}" is not known.`);
  }
  return category;
}

function contentOf(doc: Doc): string | null {
  const body = normalizeText(doc.md?.de);
  if (!doc.open) {
    return body;
  }
  const text = withoutOpenPoints(body);
  if (doc.open.length === 0) {
    return text;
  }
  const points = doc.open.map((point) => `- [${point.done ? 'x' : ' '}] ${point.text}`).join('\n');
  return [text, '## Offen', points].filter(Boolean).join('\n\n');
}

function withoutOpenPoints(body: string | null): string | null {
  const lines = body?.split('\n') ?? [];
  const start = lines.findIndex((line) => openPointsHeading.test(line));
  if (start < 0) {
    return body;
  }
  const next = lines.findIndex((line, index) => index > start && /^#{1,3}\s/.test(line));
  return normalizeText([...lines.slice(0, start), ...(next < 0 ? [] : lines.slice(next))].join('\n'));
}

function readJson<T>(file: string): T {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (error) {
    throw new Error(`${file} could not be read (${(error as Error).message}).`, { cause: error });
  }
}
