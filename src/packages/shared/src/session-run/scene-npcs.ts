import { LinkScopeKind } from '../links/can-link';
import { mentionedEntry } from '../links/entry-ref';
import type { LinkIndex } from '../links/link-index';
import { isNpc, type LinkTarget } from '../links/link-target';
import { plainText } from '../links/plain-text';

export type SceneNpc = { id: string; name: string };

const linkPattern = /\]\(([^)\s]+)/g;

export function sceneNpcs(content: string, combatants: readonly SceneNpc[], index: LinkIndex | null): SceneNpc[] {
  const linked = [...content.matchAll(linkPattern)].flatMap(([, href]) => {
    const reference = mentionedEntry(href!);
    return (reference && index?.find(reference)) ?? [];
  });
  const named =
    index
      ?.matcherFor(LinkScopeKind.Campaign)(plainText(content))
      .map(({ target }) => target) ?? [];
  const mentioned = [...linked, ...named].filter(isNpc).map(({ id, name }: LinkTarget) => ({ id, name }));
  const byId = new Map([...mentioned, ...combatants].map((npc) => [npc.id, npc]));

  return [...byId.values()];
}
