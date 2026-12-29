using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Articles.Commands.CreateArticle;

public sealed record CreateArticleCommand(
    WorldId? WorldId,
    CampaignId? CampaignId,
    string Name,
    ArticleCategory Category,
    ArticleId? ParentId,
    string? Summary,
    string? SourceKey = null,
    string? Content = null,
    ArticleDetailsData? Details = null,
    string? Language = null,
    IReadOnlyList<ArticleTextData>? OtherTexts = null) : ICommand<ArticleResponse>;
