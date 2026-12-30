using DmTool.Application.Authorization;
using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using NodaTime;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Articles;

[Mapper]
internal static partial class ArticleMapper
{
    [MapperIgnoreSource(nameof(Article.Version))]
    [MapperIgnoreSource(nameof(Article.References))]
    [MapperIgnoreSource(nameof(Article.Transitions))]
    [MapperIgnoreSource(nameof(Article.Texts))]
    [MapperIgnoreSource(nameof(Article.DeletedAt))]
    [MapperIgnoreSource(nameof(Article.IsDeleted))]
    [MapperIgnoreSource(nameof(Article.IsNpc))]
    [MapperIgnoreSource(nameof(Article.Npc))]
    [MapperIgnoreSource(nameof(Article.AssignedNpcs))]
    [MapperIgnoreSource(nameof(Article.CanHoldNpcs))]
    [MapperIgnoreSource(nameof(Article.Played))]
    [MapperIgnoreSource(nameof(Article.Vitals))]
    [MapperIgnoreSource(nameof(Article.CanBePlayed))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.WorldId)], nameof(ArticleResponse.WorldId))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.CampaignId)], nameof(ArticleResponse.CampaignId))]
    [MapProperty(nameof(Article.IsPublished), nameof(ArticleResponse.IsReleased))]
    public static partial ArticleResponse ToResponse(
        this Article article,
        string name,
        IReadOnlyList<string> aliases,
        string? summary,
        string? content,
        string? role,
        string language,
        IReadOnlyList<string> languages,
        IReadOnlyList<ArticleReferenceResponse> references,
        IReadOnlyList<SceneTransitionResponse> transitions,
        NpcDetailsResponse? npc,
        bool viewerCanEdit,
        Instant? playedAt,
        bool? isPlayed);

    [MapperIgnoreSource(nameof(Article.Version))]
    [MapperIgnoreSource(nameof(Article.References))]
    [MapperIgnoreSource(nameof(Article.Transitions))]
    [MapperIgnoreSource(nameof(Article.Texts))]
    [MapperIgnoreSource(nameof(Article.CreatedAt))]
    [MapperIgnoreSource(nameof(Article.UpdatedAt))]
    [MapperIgnoreSource(nameof(Article.DeletedAt))]
    [MapperIgnoreSource(nameof(Article.IsDeleted))]
    [MapperIgnoreSource(nameof(Article.IsNpc))]
    [MapperIgnoreSource(nameof(Article.Npc))]
    [MapperIgnoreSource(nameof(Article.AssignedNpcs))]
    [MapperIgnoreSource(nameof(Article.CanHoldNpcs))]
    [MapperIgnoreSource(nameof(Article.Played))]
    [MapperIgnoreSource(nameof(Article.Vitals))]
    [MapperIgnoreSource(nameof(Article.CanBePlayed))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.CampaignId)], nameof(ArticleSummaryResponse.CampaignId))]
    [MapProperty(nameof(Article.IsPublished), nameof(ArticleSummaryResponse.IsReleased))]
    private static partial ArticleSummaryResponse ToSummary(
        Article article,
        string name,
        string? summary,
        IReadOnlyList<string> searchTexts,
        IReadOnlyList<string> languages,
        Instant? playedAt,
        bool? isPlayed);

    // The campaign of the article, or null on the paths for players and readers.
    public static ArticleSummaryResponse ToSummary(
        this Article article, ContentLanguage reader, IAuthorizationPolicy policy, Campaign? campaign)
    {
        var text = article.TextFor(reader);
        var (playedAt, isPlayed) = article.RevealPlayed(policy, campaign);

        return ToSummary(
            article,
            text.Name,
            text.Summary,
            article.SearchTextsBeside(text, withSummaries: true),
            article.LanguageCodes(),
            playedAt,
            isPlayed);
    }

    public static (Instant? PlayedAt, bool? IsPlayed) RevealPlayed(
        this Article article, IAuthorizationPolicy policy, Campaign? campaign) =>
        article.CanBePlayed
        && campaign is not null
        && campaign.Id == article.Scope.CampaignId
        && policy.Reveal(article.Played, campaign.Members) is { } mark
            ? (mark.PlayedAt, mark.IsPlayed)
            : (null, null);

    public static NpcStatblockResponse ToResponse(this NpcStatblock statblock) =>
        new(
            statblock.EntryId?.Value,
            statblock.StatblockId?.Value,
            statblock.CharacterId?.Value,
            [.. statblock.Choices.Select(pick => new NpcStatblockChoiceResponse(pick.Choice, pick.Options))]);

    public static NpcVitalsResponse ToResponse(this NpcVitals vitals) =>
        new(
            vitals.MaximumHitPoints,
            vitals.Damage,
            vitals.TemporaryHitPoints,
            [.. vitals.Conditions.Select(condition => new FighterConditionResponse(condition.EntryId.Value, condition.Level))]);

    public static LootItemResponse ToResponse(this LootItem item) => new(item.EntryId?.Value, item.Text, Count: item.Count);

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static Guid MapWorldId(WorldId id) => id.Value;

    private static Guid MapCampaignId(CampaignId id) => id.Value;
}
