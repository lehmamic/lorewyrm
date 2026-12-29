import { LinkScopeKind } from '../links/can-link';
import { mentionedEntry } from '../links/entry-ref';
import type { LinkIndex } from '../links/link-index';
import { isNpc, type LinkTarget } from '../links/link-target';
import { plainText } from '../links/plain-text';

export const NpcSourceKind = {
  Scene: 'scene' as NpcSourceKind,
  Plot: 'plot' as NpcSourceKind,
  Session: 'session' as NpcSourceKind,
  Mention: 'mention' as NpcSourceKind,
};
export type NpcSourceKind = 'scene' | 'plot' | 'session' | 'mention';

export type NpcMention = { id: string; name: string };

export type SceneNpc = NpcMention & { kind: NpcSourceKind; plotName: string | null };

export type SceneNpcSources = {
  sceneId: string;
  assigned: readonly {
    readonly npcId: string;
    readonly name: string;
    readonly sourceId: string;
    readonly sourceName: string;
  }[];
  added: readonly { readonly sceneId: string; readonly npcId: string; readonly name: string }[];
  content: string;
  language: string | null;
  combatants: readonly NpcMention[];
  index: LinkIndex | null;
  companionIds: ReadonlySet<string>;
};

type NpcCombatant = { readonly npcId: string | null | undefined; readonly name: string };

export function npcMentionsOf(encounters: readonly { readonly combatants: readonly NpcCombatant[] }[]): NpcMention[] {
  return encounters.flatMap(({ combatants }) =>
    combatants.flatMap(({ npcId, name }) => (npcId ? [{ id: npcId, name }] : [])),
  );
}

type MentionSources = Pick<SceneNpcSources, 'content' | 'language' | 'combatants' | 'index'>;

const linkPattern = /\]\(([^)\s]+)/g;

function mentionedNpcs({ content, language, combatants, index }: MentionSources): NpcMention[] {
  const linked = [...content.matchAll(linkPattern)].flatMap(([, href]) => {
    const reference = mentionedEntry(href!);
    return (reference && index?.find(reference)) ?? [];
  });
  const named =
    index
      ?.matcherFor(
        LinkScopeKind.Campaign,
        language,
      )(plainText(content))
      .map(({ target }) => target) ?? [];
  const mentioned = [...linked, ...named].filter(isNpc).map(({ id, name }: LinkTarget) => ({ id, name }));

  return [...new Map([...mentioned, ...combatants].map((npc) => [npc.id, npc])).values()];
}

// One entry per NPC, from the strongest source: the scene, a plot above it, this session, the text or an encounter
export function sceneNpcs({
  sceneId,
  assigned,
  added,
  content,
  language,
  combatants,
  index,
  companionIds,
}: SceneNpcSources): SceneNpc[] {
  const npcOf = (id: string, name: string, kind: NpcSourceKind, plotName: string | null = null) => ({
    id,
    name,
    kind,
    plotName,
  });
  const ranked: readonly SceneNpc[] = [
    // One per NPC already, with the scene before the plots above it
    ...assigned.map(({ npcId, name, sourceId, sourceName }) =>
      sourceId === sceneId
        ? npcOf(npcId, name, NpcSourceKind.Scene)
        : npcOf(npcId, name, NpcSourceKind.Plot, sourceName),
    ),
    ...added
      .filter((entry) => entry.sceneId === sceneId)
      .map(({ npcId, name }) => npcOf(npcId, name, NpcSourceKind.Session)),
    ...mentionedNpcs({ content, language, combatants, index }).map(({ id, name }) =>
      npcOf(id, name, NpcSourceKind.Mention),
    ),
  ];
  const byId = new Map<string, SceneNpc>();

  for (const npc of ranked) {
    if (!byId.has(npc.id) && !companionIds.has(npc.id)) {
      byId.set(npc.id, npc);
    }
  }

  return [...byId.values()];
}
