using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.Mcp;

public sealed record OverviewArticle(Guid Id, string Name, ArticleCategory Category, Guid? ParentId, bool IsReleased, bool? IsPlayed)
{
    internal static OverviewArticle From(ArticleSummaryResponse article) =>
        new(article.Id, article.Name, article.Category, article.ParentId, article.IsReleased, article.IsPlayed);
}
