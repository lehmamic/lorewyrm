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
    ArticleStatusModel Status,
    string? Summary,
    string? Content,
    [property: GraphQLDescription("What a person is or does, as free text. Null for every other category.")] string? Role,
    [property: GraphQLDescription("The articles it refers to, one per field. The fields faction and location of a person are repeated under their former names affiliation and residence for older clients.")]
    IReadOnlyList<ArticleReferenceModel> References,
    IReadOnlyList<SceneTransitionModel> Transitions,
    string? SourceKey,
    [property: GraphQLDeprecated("Use status, PUBLISHED means the players can read it.")] bool IsReleased,
    [property: GraphQLDescription("The details of an NPC. Null for everything but a person of a campaign.")] NpcDetailsModel? Npc,
    bool IsCampaignArticle,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt,
    [property: GraphQLDescription(PlayedDescriptions.PlayedAt)] Instant? PlayedAt,
    [property: GraphQLDescription(PlayedDescriptions.IsPlayed)] bool? IsPlayed,
    [property: GraphQLDescription("The language of the shown texts: that of the user, else English, else the one the article has.")]
    string Language,
    [property: GraphQLDescription("The languages the article has a text in.")] IReadOnlyList<string> Languages)
{
    public static ArticleModel From(ArticleResponse article) =>
        new(
            ArticleId.From(article.Id),
            article.Name,
            article.Aliases,
            article.Category,
            article.ParentId is { } parentId ? ArticleId.From(parentId) : null,
            article.Order,
            ArticleStatusModels.From(article.Status),
            article.Summary,
            article.Content,
            article.Role,
            ArticleReferenceFields.WithFormerNames(
                [.. article.References.Select(ArticleReferenceModel.From)],
                reference => reference.Field,
                (reference, field) => reference with { Field = field }),
            [.. article.Transitions.Select(SceneTransitionModel.From)],
            article.SourceKey,
            article.IsReleased,
            article.Npc is { } npc ? NpcDetailsModel.From(npc) : null,
            article.CampaignId is not null,
            article.ViewerCanEdit,
            article.CreatedAt,
            article.UpdatedAt,
            article.PlayedAt,
            article.IsPlayed,
            article.Language,
            article.Languages);
}
