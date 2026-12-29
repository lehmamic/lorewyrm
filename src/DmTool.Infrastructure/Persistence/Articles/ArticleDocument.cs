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
    ArticleStatusDocument Status,
    string? Summary,
    string? Content,
    IReadOnlyList<ArticleReferenceDocument> References,
    IReadOnlyList<SceneTransitionDocument> Transitions,
    string? SourceKey,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    NpcDocument? Npc = null,
    [property: BsonIgnoreIfNull] long? Version = null,
    IReadOnlyList<string>? Aliases = null,
    string? Role = null,
    IReadOnlyList<ArticleId>? AssignedNpcs = null,
    Instant? PlayedAt = null,
    [property: BsonIgnoreIfNull] NpcVitalsDocument? Vitals = null,
    [property: BsonIgnoreIfNull] bool? IsReady = null,
    // Null on a document of an older server. Its texts are the fields above, which stay written for such a server.
    [property: BsonIgnoreIfNull] IReadOnlyList<ArticleTextDocument>? Texts = null)
{
    public const string CollectionName = "articles";

    public ArticleId? RoleSource =>
        References?.FirstOrDefault(reference => reference.Field == ArticleReferenceFields.FormerRole)?.Target;

    public ArticleId? PendingRole => Texts is null && Role is null ? RoleSource : null;

    public static ArticleDocument From(Article article)
    {
        var (status, isReady) = ArticleStatusDocuments.From(article.Status);
        var former = article.TextFor(ContentLanguage.Migrated);

        return new(
            article.Id,
            article.Scope.WorldId,
            article.Scope.CampaignId,
            former.Name,
            article.Category,
            article.ParentId,
            article.Order,
            status,
            former.Summary,
            former.Content,
            WithFormerNames(ReferencesOf(article, former.RoleSource)),
            [.. article.Transitions.Select(transition => new SceneTransitionDocument(transition.Target, transition.Condition))],
            article.SourceKey,
            article.CreatedAt,
            article.UpdatedAt,
            article.DeletedAt,
            article.Npc is null && former.Npc == NpcTexts.Empty
                ? null
                : NpcDocument.From(article.Npc ?? NpcDetails.Empty, former.Npc),
            article.Version,
            former.Aliases,
            former.Role,
            article.AssignedNpcs.Value,
            article.Played.Value.PlayedAt,
            article.Vitals is { } vitals ? NpcVitalsDocument.From(vitals.Value) : null,
            isReady,
            [.. article.Texts.Select(ArticleTextDocument.From)]);
    }

    public static IReadOnlyList<ArticleReferenceDocument> WithFormerNames(IReadOnlyList<ArticleReferenceDocument> references) =>
        ArticleReferenceFields.WithFormerNames(references, reference => reference.Field, Rename);

    public static IReadOnlyList<ArticleReferenceDocument> WithCurrentNames(IReadOnlyList<ArticleReferenceDocument> references) =>
        ArticleReferenceFields.WithCurrentNames(references, reference => reference.Field, Rename);

    public Article ToArticle(string? pendingRole = null) =>
        new(
            Id,
            new ArticleScope(WorldId, CampaignId),
            Texts?.Select(text => text.ToText()).ToList() ?? [FormerText(pendingRole)],
            Category,
            ParentId,
            Order,
            Status.ToArticleStatus(IsReady),
            [
                .. WithCurrentNames(References ?? [])
                    .Where(reference => reference.Field != ArticleReferenceFields.FormerRole)
                    .Select(reference => new ArticleReference(reference.Field, reference.Target)),
            ],
            [.. (Transitions ?? []).Select(transition => new SceneTransition(transition.Target, transition.Condition))],
            SourceKey,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Npc?.ToNpcDetails(),
            Version,
            AssignedNpcs,
            PlayedAt,
            Vitals?.ToVitals());

    private ArticleText FormerText(string? pendingRole) =>
        new(
            ContentLanguage.Migrated,
            Name,
            Aliases ?? [],
            Summary,
            Role ?? pendingRole,
            RoleSource,
            Content,
            Npc?.ToNpcTexts() ?? NpcTexts.Empty);

    private static IReadOnlyList<ArticleReferenceDocument> ReferencesOf(Article article, ArticleId? roleSource)
    {
        var references = article.References
            .Select(reference => new ArticleReferenceDocument(reference.Field, reference.Target));

        return roleSource is { } source
            ? [.. references, new ArticleReferenceDocument(ArticleReferenceFields.FormerRole, source)]
            : [.. references];
    }

    private static ArticleReferenceDocument Rename(ArticleReferenceDocument reference, string field) =>
        reference with { Field = field };
}
