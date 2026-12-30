import { isCampaignNpc } from '../articles/article-category';
import type { BookPosition } from '../books/book-position';
import { LinkKind } from '../links/link-kind';

export const AppPath = {
  Dashboard: '/' as AppPath,
  Campaigns: '/campaigns' as AppPath,
  NewCampaign: '/campaigns/new' as AppPath,
  Characters: '/characters' as AppPath,
  Worlds: '/worlds' as AppPath,
  NewWorld: '/worlds/new' as AppPath,
  Settings: '/settings' as AppPath,
  Admin: '/admin' as AppPath,
  Compendium: '/compendium' as AppPath,
};
export type AppPath =
  | '/'
  | '/campaigns'
  | '/campaigns/new'
  | '/characters'
  | '/worlds'
  | '/worlds/new'
  | '/settings'
  | '/admin'
  | '/compendium';

export const adminBooksPath = `${AppPath.Admin}/books`;
export const adminUsersPath = `${AppPath.Admin}/users`;
export const adminMigrationsPath = `${AppPath.Admin}/migrations`;
export const adminExtensionsPath = `${AppPath.Admin}/extensions`;
export const adminCleanupPath = `${AppPath.Admin}/cleanup`;

export function adminCleanupPackPath(packId: string): string {
  return `${adminCleanupPath}/packs/${encodeURIComponent(packId)}`;
}

export function adminCleanupEntryPath(entryId: string): string {
  return `${adminCleanupPath}/entries/${encodeURIComponent(entryId)}`;
}

export function adminCleanupLayerPath(entryId: string, packId: string): string {
  return `${adminCleanupEntryPath(entryId)}/layers/${encodeURIComponent(packId)}`;
}

export function adminPluginPath(systemId: string): string {
  return `${adminExtensionsPath}/plugins/${encodeURIComponent(systemId)}`;
}

export function adminContentPackPath(packId: string): string {
  return `${adminExtensionsPath}/packs/${encodeURIComponent(packId)}`;
}

export function adminBookPath(bookId: string): string {
  return `${adminBooksPath}/${encodeURIComponent(bookId)}`;
}

export function adminMigrationPath(runId: string): string {
  return `${adminMigrationsPath}/${encodeURIComponent(runId)}`;
}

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

function withSearch(path: string, search?: string): string {
  return search ? `${path}?${search}` : path;
}

export function compendiumPath(campaignId: string | null, search?: string): string {
  return withSearch(campaignId ? `${campaignPath(campaignId)}/compendium` : AppPath.Compendium, search);
}

export function compendiumEntryPath(campaignId: string | null, entryId: string, version?: string): string {
  const path = `${compendiumPath(campaignId)}/entries/${encodeURIComponent(entryId)}`;

  return version ? `${path}?version=${encodeURIComponent(version)}` : path;
}

export function compendiumPrintPath(campaignId: string, search: string): string {
  return `${compendiumPath(campaignId)}/print?${search}`;
}

export function compendiumEntryPrintPath(campaignId: string, entryId: string): string {
  return compendiumPrintPath(campaignId, new URLSearchParams({ id: entryId }).toString());
}

export function booksPath(campaignId: string | null, search?: string): string {
  return withSearch(`${compendiumPath(campaignId)}/books`, search);
}

export function bookPath(campaignId: string | null, bookId: string, search?: string): string {
  return withSearch(`${booksPath(campaignId)}/${encodeURIComponent(bookId)}`, search);
}

export function bookSectionPath(
  campaignId: string | null,
  bookId: string,
  { chapterId, sectionId, heading }: BookPosition,
  search?: string,
): string {
  const path = withSearch(
    `${bookPath(campaignId, bookId)}/${encodeURIComponent(chapterId)}/${encodeURIComponent(sectionId)}`,
    search,
  );

  return heading ? `${path}#${encodeURIComponent(heading)}` : path;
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

export function worldWikiPath(worldId: string, articleId?: string, search?: string): string {
  const wiki = `${worldPath(worldId)}/wiki`;
  return withSearch(articleId ? `${wiki}/${encodeURIComponent(articleId)}` : wiki, search);
}

export function campaignArticlesPath(campaignId: string, articleId?: string, search?: string): string {
  const articles = `${campaignPath(campaignId)}/articles`;
  return withSearch(articleId ? `${articles}/${encodeURIComponent(articleId)}` : articles, search);
}

export function campaignNpcsPath(campaignId: string, articleId?: string, search?: string): string {
  const npcs = `${campaignPath(campaignId)}/npcs`;
  return withSearch(articleId ? `${npcs}/${encodeURIComponent(articleId)}` : npcs, search);
}

export function campaignArticlePath(campaignId: string, article: { id: string; category: string | null }): string {
  return isCampaignNpc({ category: article.category, isCampaignArticle: true })
    ? campaignNpcsPath(campaignId, article.id)
    : campaignArticlesPath(campaignId, article.id);
}

export function campaignSessionsPath(campaignId: string, sessionId?: string, search?: string): string {
  const sessions = `${campaignPath(campaignId)}/sessions`;
  return withSearch(sessionId ? `${sessions}/${encodeURIComponent(sessionId)}` : sessions, search);
}

export function newSessionLogPath(campaignId: string, sessionId: string, search?: string): string {
  return withSearch(`${campaignSessionsPath(campaignId, sessionId)}/logs/new`, search);
}

export const logParameter = 'log';

export function sessionLogPath(campaignId: string, sessionId: string, logId: string, search?: string): string {
  const parameters = new URLSearchParams(search);
  parameters.set(logParameter, logId);

  return `${campaignSessionsPath(campaignId, sessionId)}?${parameters.toString()}`;
}

export function campaignStoryPath(campaignId: string, search?: string): string {
  return withSearch(`${campaignPath(campaignId)}/story`, search);
}

export function campaignStoryPrintPath(campaignId: string, search?: string): string {
  return withSearch(`${campaignPath(campaignId)}/story/print`, search);
}

export const RunTab = {
  Scene: 'scene' as RunTab,
  Initiative: 'initiative' as RunTab,
  Npcs: 'npcs' as RunTab,
  Characters: 'characters' as RunTab,
};
export type RunTab = 'scene' | 'initiative' | 'npcs' | 'characters';

export const sessionPattern = `${AppPath.Campaigns}/:campaignId/sessions/:sessionId/*`;
export const sessionRunPattern = `${AppPath.Campaigns}/:campaignId/sessions/:sessionId/run`;

export function sessionRunPath(campaignId: string, sessionId: string): string {
  return `${campaignSessionsPath(campaignId, sessionId)}/run`;
}

export function campaignEncountersPath(campaignId: string, encounterId?: string, search?: string): string {
  const encounters = `${campaignPath(campaignId)}/encounters`;
  return withSearch(encounterId ? `${encounters}/${encodeURIComponent(encounterId)}` : encounters, search);
}

export function campaignPlanPath(campaignId: string, articleId?: string, search?: string): string {
  const plan = `${campaignPath(campaignId)}/plan`;
  return withSearch(articleId ? `${plan}/${encodeURIComponent(articleId)}` : plan, search);
}

export function campaignCharactersPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/characters`;
}

export function charactersPath(campaignId: string | null): string {
  return campaignId ? campaignCharactersPath(campaignId) : AppPath.Characters;
}

export function characterPath(campaignId: string | null, characterId: string, search?: string): string {
  return withSearch(`${charactersPath(campaignId)}/${encodeURIComponent(characterId)}`, search);
}

// Why: an id of a plugin cannot start with an underscore.
export const secretsSectionId = '_secrets';

export function characterSecretsPath(campaignId: string | null, characterId: string): string {
  return characterPath(campaignId, characterId, `section=${secretsSectionId}`);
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

export function campaignStatblocksPath(campaignId: string, statblockId?: string, search?: string): string {
  const statblocks = `${campaignPath(campaignId)}/statblocks`;
  return withSearch(statblockId ? `${statblocks}/${encodeURIComponent(statblockId)}` : statblocks, search);
}

export function statblockPrintPath(campaignId: string, statblockId: string): string {
  return `${campaignStatblocksPath(campaignId, statblockId)}/print`;
}

export type EntryLocation = { campaignId: string | null; worldId: string | null };

export function entryTargetPath(
  {
    kind,
    id,
    category,
    isCampaignArticle,
  }: { kind: LinkKind; id: string; category: string | null; isCampaignArticle: boolean },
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
      return campaignArticlePath(campaignId, { id, category });
  }
}
