using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Articles;

[Mapper]
internal static partial class ArticleMapper
{
    [MapperIgnoreSource(nameof(Article.References))]
    [MapperIgnoreSource(nameof(Article.Transitions))]
    [MapperIgnoreSource(nameof(Article.DeletedAt))]
    [MapperIgnoreSource(nameof(Article.IsDeleted))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.WorldId)], nameof(ArticleResponse.WorldId))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.CampaignId)], nameof(ArticleResponse.CampaignId))]
    public static partial ArticleResponse ToResponse(
        this Article article,
        IReadOnlyList<ArticleReferenceResponse> references,
        IReadOnlyList<SceneTransitionResponse> transitions,
        bool viewerCanEdit);

    [MapperIgnoreSource(nameof(Article.References))]
    [MapperIgnoreSource(nameof(Article.Transitions))]
    [MapperIgnoreSource(nameof(Article.Content))]
    [MapperIgnoreSource(nameof(Article.CreatedAt))]
    [MapperIgnoreSource(nameof(Article.UpdatedAt))]
    [MapperIgnoreSource(nameof(Article.DeletedAt))]
    [MapperIgnoreSource(nameof(Article.IsDeleted))]
    [MapProperty([nameof(Article.Scope), nameof(ArticleScope.CampaignId)], nameof(ArticleSummaryResponse.CampaignId))]
    public static partial ArticleSummaryResponse ToSummary(this Article article);

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static Guid MapWorldId(WorldId id) => id.Value;

    private static Guid MapCampaignId(CampaignId id) => id.Value;
}
