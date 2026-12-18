import { useMemo } from 'react';
import { useMatches } from 'react-router';

import { useLinkIndex } from '../links/link-index-context';
import { LinkKind } from '../links/link-kind';
import { ViewKind } from './view-kind';

export type CurrentView = {
  kind: ViewKind;
  campaignId: string | null;
  worldId: string | null;
  entityId: string | null;
  title: string | null;
};

const entityParameters: readonly { name: string; kind: ViewKind; linkKind?: LinkKind }[] = [
  { name: 'sessionId', kind: ViewKind.Session },
  { name: 'articleId', kind: ViewKind.Article, linkKind: LinkKind.Article },
  { name: 'encounterId', kind: ViewKind.Encounter },
  { name: 'characterId', kind: ViewKind.Character, linkKind: LinkKind.Character },
  { name: 'statblockId', kind: ViewKind.Statblock, linkKind: LinkKind.Statblock },
  { name: 'entryId', kind: ViewKind.CompendiumEntry, linkKind: LinkKind.Compendium },
  { name: 'bookId', kind: ViewKind.Book },
];

function placeOf(campaignId: string | null, worldId: string | null): ViewKind {
  if (campaignId) {
    return ViewKind.Campaign;
  }
  return worldId ? ViewKind.World : ViewKind.App;
}

export function useCurrentView(): CurrentView {
  const params = useMatches().at(-1)?.params;
  const index = useLinkIndex();
  const campaignId = params?.campaignId ?? null;
  const worldId = params?.worldId ?? null;
  const entity = entityParameters.find(({ name }) => params?.[name]);
  const entityId = (entity && params?.[entity.name]) ?? null;
  const title = entity?.linkKind && entityId ? index?.find({ kind: entity.linkKind, id: entityId })?.name : null;
  const kind = entity?.kind ?? placeOf(campaignId, worldId);

  return useMemo(
    () => ({ kind, campaignId, worldId, entityId, title: title ?? null }),
    [kind, campaignId, worldId, entityId, title],
  );
}
