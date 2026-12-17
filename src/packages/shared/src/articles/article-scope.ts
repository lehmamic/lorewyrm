export const ArticleScopeKind = {
  World: 'world' as ArticleScopeKind,
  Campaign: 'campaign' as ArticleScopeKind,
};
export type ArticleScopeKind = 'world' | 'campaign';

export type ArticleScope = {
  kind: ArticleScopeKind;
  id: string;
};

export function scopeVariables(scope: ArticleScope): { worldId: string | null; campaignId: string | null } {
  return scope.kind === ArticleScopeKind.World
    ? { worldId: scope.id, campaignId: null }
    : { worldId: null, campaignId: scope.id };
}
