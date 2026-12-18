using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record ArticleSummaryResponse(
    Guid Id,
    Guid? CampaignId,
    Guid? ParentId,
    string Name,
    ArticleCategory Category,
    int? Order,
    ArticleStatus Status,
    string? Summary,
    string? SourceKey,
    bool IsReleased);
