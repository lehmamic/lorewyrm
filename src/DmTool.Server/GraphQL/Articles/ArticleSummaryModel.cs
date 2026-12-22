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
    ArticleStatusModel Status,
    string? Summary,
    string? SourceKey,
    [property: GraphQLDeprecated("Use status, PUBLISHED means the players can read it.")] bool IsReleased)
{
    public static ArticleSummaryModel From(ArticleSummaryResponse article) =>
        new(
            ArticleId.From(article.Id),
            article.ParentId is { } parentId ? ArticleId.From(parentId) : null,
            article.CampaignId is not null,
            article.Name,
            article.Category,
            article.Order,
            ArticleStatusModels.From(article.Status),
            article.Summary,
            article.SourceKey,
            article.IsReleased);
}
