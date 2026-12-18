using DmTool.Application.Articles;
using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("Article")]
public sealed record ArticleModel(
    ArticleId Id,
    string Name,
    [property: GraphQLDescription("Other names the article is known by; mentions of them are linked.")] IReadOnlyList<string> Aliases,
    ArticleCategory Category,
    [property: ID("Article")] ArticleId? ParentId,
    int? Order,
    ArticleStatus Status,
    string? Summary,
    string? Content,
    IReadOnlyList<ArticleReferenceModel> References,
    IReadOnlyList<SceneTransitionModel> Transitions,
    string? SourceKey,
    [property: GraphQLDescription("Whether the players of the campaign can read the article.")] bool IsReleased,
    [property: GraphQLDescription("The details of an NPC. Null for everything but a person of a campaign.")] NpcDetailsModel? Npc,
    bool IsCampaignArticle,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public static ArticleModel From(ArticleResponse article) =>
        new(
            ArticleId.From(article.Id),
            article.Name,
            article.Aliases,
            article.Category,
            article.ParentId is { } parentId ? ArticleId.From(parentId) : null,
            article.Order,
            article.Status,
            article.Summary,
            article.Content,
            [.. article.References.Select(ArticleReferenceModel.From)],
            [.. article.Transitions.Select(SceneTransitionModel.From)],
            article.SourceKey,
            article.IsReleased,
            article.Npc is { } npc ? NpcDetailsModel.From(npc) : null,
            article.CampaignId is not null,
            article.ViewerCanEdit,
            article.CreatedAt,
            article.UpdatedAt);
}
