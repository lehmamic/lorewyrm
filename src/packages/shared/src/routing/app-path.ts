import { LinkKind } from '../links/link-kind';

export const AppPath = {
  Dashboard: '/' as AppPath,
  Campaigns: '/campaigns' as AppPath,
  NewCampaign: '/campaigns/new' as AppPath,
  Characters: '/characters' as AppPath,
  Worlds: '/worlds' as AppPath,
  NewWorld: '/worlds/new' as AppPath,
  Settings: '/settings' as AppPath,
};
export type AppPath = '/' | '/campaigns' | '/campaigns/new' | '/characters' | '/worlds' | '/worlds/new' | '/settings';

export const newCharacterParameter = 'new';
export const newCharacterPath = `${AppPath.Characters}?${newCharacterParameter}=1`;

export function settingsPath(section: string): string {
  return `${AppPath.Settings}/${section}`;
}

export function campaignPath(id: string): string {
  return `${AppPath.Campaigns}/${encodeURIComponent(id)}`;
}

export function campaignSettingsPath(id: string): string {
  return `${campaignPath(id)}/settings`;
}

export function campaignCompendiumPath(campaignId: string, search?: string): string {
  return `${campaignPath(campaignId)}/compendium${search ? `?${search}` : ''}`;
}

export function compendiumEntryPath(campaignId: string, entryId: string): string {
  return `${campaignCompendiumPath(campaignId)}/entries/${encodeURIComponent(entryId)}`;
}

export function compendiumPrintPath(campaignId: string, search: string): string {
  return `${campaignCompendiumPath(campaignId)}/print?${search}`;
}

export function compendiumEntryPrintPath(campaignId: string, entryId: string): string {
  return compendiumPrintPath(campaignId, new URLSearchParams({ id: entryId }).toString());
}

export function campaignBooksPath(campaignId: string): string {
  return `${campaignCompendiumPath(campaignId)}/books`;
}

export function campaignBookPath(campaignId: string, bookId: string): string {
  return `${campaignBooksPath(campaignId)}/${encodeURIComponent(bookId)}`;
}

export function bookSectionPath(campaignId: string, bookId: string, chapterId: string, sectionId: string): string {
  return `${campaignBookPath(campaignId, bookId)}/${encodeURIComponent(chapterId)}/${encodeURIComponent(sectionId)}`;
}

export function campaignMembersPath(id: string): string {
  return `${campaignPath(id)}/members`;
}

export function newCampaignPath(worldId?: string): string {
  return worldId ? `${AppPath.NewCampaign}?world=${encodeURIComponent(worldId)}` : AppPath.NewCampaign;
}

export function worldPath(id: string): string {
  return `${AppPath.Worlds}/${encodeURIComponent(id)}`;
}

export function worldSettingsPath(id: string): string {
  return `${worldPath(id)}/settings`;
}

export function worldMembersPath(id: string): string {
  return `${worldPath(id)}/members`;
}

export function invitationPath(token: string): string {
  return `/invitations/${encodeURIComponent(token)}`;
}

export function worldWikiPath(worldId: string, articleId?: string): string {
  const wiki = `${worldPath(worldId)}/wiki`;
  return articleId ? `${wiki}/${encodeURIComponent(articleId)}` : wiki;
}

export function campaignArticlesPath(campaignId: string, articleId?: string): string {
  const articles = `${campaignPath(campaignId)}/articles`;
  return articleId ? `${articles}/${encodeURIComponent(articleId)}` : articles;
}

export function campaignSessionsPath(campaignId: string, sessionId?: string): string {
  const sessions = `${campaignPath(campaignId)}/sessions`;
  return sessionId ? `${sessions}/${encodeURIComponent(sessionId)}` : sessions;
}

export const RunTab = {
  Scene: 'scene' as RunTab,
  Initiative: 'initiative' as RunTab,
};
export type RunTab = 'scene' | 'initiative';

export const sessionPattern = `${AppPath.Campaigns}/:campaignId/sessions/:sessionId/*`;
export const sessionRunPattern = `${AppPath.Campaigns}/:campaignId/sessions/:sessionId/run`;

export function sessionRunPath(campaignId: string, sessionId: string): string {
  return `${campaignSessionsPath(campaignId, sessionId)}/run`;
}

export function campaignEncountersPath(campaignId: string, encounterId?: string): string {
  const encounters = `${campaignPath(campaignId)}/encounters`;
  return encounterId ? `${encounters}/${encodeURIComponent(encounterId)}` : encounters;
}

export function campaignPlanPath(campaignId: string, articleId?: string): string {
  const plan = `${campaignPath(campaignId)}/plan`;
  return articleId ? `${plan}/${encodeURIComponent(articleId)}` : plan;
}

export function campaignCharactersPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/characters`;
}

export function charactersPath(campaignId: string | null): string {
  return campaignId ? campaignCharactersPath(campaignId) : AppPath.Characters;
}

export function characterPath(campaignId: string | null, characterId: string): string {
  return `${charactersPath(campaignId)}/${encodeURIComponent(characterId)}`;
}

export function characterPrintPath(campaignId: string | null, characterId: string): string {
  return `${characterPath(campaignId, characterId)}/print`;
}

export function characterSpellsPrintPath(campaignId: string | null, characterId: string): string {
  return `${characterPrintPath(campaignId, characterId)}/spells`;
}

export function characterWorkflowPath(campaignId: string | null, characterId: string): string {
  return `${characterPath(campaignId, characterId)}/workflow`;
}

export function campaignStatblocksPath(campaignId: string, statblockId?: string): string {
  const statblocks = `${campaignPath(campaignId)}/statblocks`;
  return statblockId ? `${statblocks}/${encodeURIComponent(statblockId)}` : statblocks;
}

export function statblockPrintPath(campaignId: string, statblockId: string): string {
  return `${campaignStatblocksPath(campaignId, statblockId)}/print`;
}

export type EntryLocation = { campaignId: string | null; worldId: string | null };

export function entryTargetPath(
  { kind, id, isCampaignArticle }: { kind: LinkKind; id: string; isCampaignArticle: boolean },
  { campaignId, worldId }: EntryLocation,
): string | null {
  if (kind === LinkKind.Article && !isCampaignArticle) {
    return worldId && worldWikiPath(worldId, id);
  }
  if (!campaignId) {
    return null;
  }
  switch (kind) {
    case LinkKind.Character:
      return characterPath(campaignId, id);
    case LinkKind.Statblock:
      return campaignStatblocksPath(campaignId, id);
    case LinkKind.Compendium:
      return compendiumEntryPath(campaignId, id);
    default:
      return campaignArticlesPath(campaignId, id);
  }
}
