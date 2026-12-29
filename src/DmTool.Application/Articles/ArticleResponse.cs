using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Application.Articles;

public sealed record ArticleResponse(
    Guid Id,
    Guid WorldId,
    Guid? CampaignId,
    string Name,
    IReadOnlyList<string> Aliases,
    ArticleCategory Category,
    Guid? ParentId,
    int? Order,
    ArticleStatus Status,
    string? Summary,
    string? Content,
    string? Role,
    IReadOnlyList<ArticleReferenceResponse> References,
    IReadOnlyList<SceneTransitionResponse> Transitions,
    string? SourceKey,
    bool IsReleased,
    NpcDetailsResponse? Npc,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? PlayedAt,
    bool? IsPlayed,
    string Language,
    IReadOnlyList<string> Languages);
