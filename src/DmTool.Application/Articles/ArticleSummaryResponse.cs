using DmTool.Domain.Articles;
using NodaTime;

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
    bool IsReleased,
    Instant? PlayedAt,
    bool? IsPlayed,
    IReadOnlyList<string> SearchTexts,
    IReadOnlyList<string> Languages);
