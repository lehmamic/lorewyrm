using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record ArticleDocument(
    ArticleId Id,
    WorldId WorldId,
    CampaignId? CampaignId,
    string Name,
    ArticleCategory Category,
    ArticleId? ParentId,
    int? Order,
    ArticleStatus Status,
    string? Summary,
    string? Content,
    IReadOnlyList<ArticleReferenceDocument> References,
    IReadOnlyList<SceneTransitionDocument> Transitions,
    string? SourceKey,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    NpcDocument? Npc = null,
    bool IsReleased = false,
    [property: BsonIgnoreIfNull] long? Version = null,
    IReadOnlyList<string>? Aliases = null)
{
    public const string CollectionName = "articles";

    public static ArticleDocument From(Article article) =>
        new(
            article.Id,
            article.Scope.WorldId,
            article.Scope.CampaignId,
            article.Name,
            article.Category,
            article.ParentId,
            article.Order,
            article.Status,
            article.Summary,
            article.Content,
            [.. article.References.Select(reference => new ArticleReferenceDocument(reference.Field, reference.Target))],
            [.. article.Transitions.Select(transition => new SceneTransitionDocument(transition.Target, transition.Condition))],
            article.SourceKey,
            article.CreatedAt,
            article.UpdatedAt,
            article.DeletedAt,
            article.Npc is { } npc ? NpcDocument.From(npc) : null,
            article.IsReleased,
            article.Version,
            article.Aliases);

    public Article ToArticle() =>
        new(
            Id,
            new ArticleScope(WorldId, CampaignId),
            Name,
            Category,
            ParentId,
            Order,
            Status,
            Summary,
            Content,
            [.. (References ?? []).Select(reference => new ArticleReference(reference.Field, reference.Target))],
            [.. (Transitions ?? []).Select(transition => new SceneTransition(transition.Target, transition.Condition))],
            SourceKey,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Npc?.ToNpcDetails(),
            IsReleased,
            Version,
            Aliases);
}
