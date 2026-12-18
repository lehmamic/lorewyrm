using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("ArticleSummary")]
public sealed record ArticleSummaryModel(
    [property: ID("Article")] ArticleId ArticleId,
    [property: ID("Article")] ArticleId? ParentId,
    bool IsCampaignArticle,
    string Name,
    ArticleCategory Category,
    int? Order,
    ArticleStatus Status,
    string? Summary,
    string? SourceKey,
    bool IsReleased)
{
    public static ArticleSummaryModel From(ArticleSummaryResponse article) =>
        new(
            ArticleId.From(article.Id),
            article.ParentId is { } parentId ? ArticleId.From(parentId) : null,
            article.CampaignId is not null,
            article.Name,
            article.Category,
            article.Order,
            article.Status,
            article.Summary,
            article.SourceKey,
            article.IsReleased);
}
