using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Articles;

[Mapper]
internal static partial class ArticleMapper
{
    [MapperIgnoreSource(nameof(Article.Version))]
    [MapperIgnoreSource(nameof(Article.References))]
    [MapperIgnoreSource(nameof(Article.Transitions))]
    [MapperIgnoreSource(nameof(Article.RoleSource))]
    [MapperIgnoreSource(nameof(Article.DeletedAt))]
    [MapperIgnoreSource(nameof(Article.IsDeleted))]
    [MapperIgnoreSource(nameof(Article.IsNpc))]
    [MapperIgnoreSource(nameof(Article.Npc))]
    [MapperIgnoreSource(nameof(Article.AssignedNpcs))]
    [MapperIgnoreSource(nameof(Article.CanHoldNpcs))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.WorldId)], nameof(ArticleResponse.WorldId))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.CampaignId)], nameof(ArticleResponse.CampaignId))]
    [MapProperty(nameof(Article.IsPublished), nameof(ArticleResponse.IsReleased))]
    public static partial ArticleResponse ToResponse(
        this Article article,
        IReadOnlyList<ArticleReferenceResponse> references,
        IReadOnlyList<SceneTransitionResponse> transitions,
        NpcDetailsResponse? npc,
        bool viewerCanEdit);

    [MapperIgnoreSource(nameof(Article.Version))]
    [MapperIgnoreSource(nameof(Article.References))]
    [MapperIgnoreSource(nameof(Article.Transitions))]
    [MapperIgnoreSource(nameof(Article.Content))]
    [MapperIgnoreSource(nameof(Article.Role))]
    [MapperIgnoreSource(nameof(Article.RoleSource))]
    [MapperIgnoreSource(nameof(Article.Aliases))]
    [MapperIgnoreSource(nameof(Article.CreatedAt))]
    [MapperIgnoreSource(nameof(Article.UpdatedAt))]
    [MapperIgnoreSource(nameof(Article.DeletedAt))]
    [MapperIgnoreSource(nameof(Article.IsDeleted))]
    [MapperIgnoreSource(nameof(Article.IsNpc))]
    [MapperIgnoreSource(nameof(Article.Npc))]
    [MapperIgnoreSource(nameof(Article.AssignedNpcs))]
    [MapperIgnoreSource(nameof(Article.CanHoldNpcs))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.CampaignId)], nameof(ArticleSummaryResponse.CampaignId))]
    [MapProperty(nameof(Article.IsPublished), nameof(ArticleSummaryResponse.IsReleased))]
    public static partial ArticleSummaryResponse ToSummary(this Article article);

    public static NpcStatblockResponse ToResponse(this NpcStatblock statblock) =>
        new(statblock.EntryId?.Value, statblock.StatblockId?.Value, statblock.CharacterId?.Value);

    public static LootItemResponse ToResponse(this LootItem item) => new(item.EntryId?.Value, item.Text);

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static Guid MapWorldId(WorldId id) => id.Value;

    private static Guid MapCampaignId(CampaignId id) => id.Value;
}
