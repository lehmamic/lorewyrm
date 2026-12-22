using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record ArticleVisibility(
    ArticleScope Scope, ArticleVisibilityLevel InCampaign, ArticleVisibilityLevel InWorld)
{
    public bool CanSee(Article article) =>
        !article.IsDeleted
        && Scope.CanReference(article.Scope)
        && (article.Scope.IsCampaign ? InCampaign : InWorld) switch
        {
            ArticleVisibilityLevel.All => true,
            ArticleVisibilityLevel.Published => article.IsPublished,
            _ => false,
        };
}
