using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record NpcSummaryResponse(
    Guid Id,
    string Name,
    string? Summary,
    ArticleStatus Status,
    bool IsReleased,
    string? Role,
    string? Faction,
    string? Location,
    NpcParentResponse? Parent,
    IReadOnlyList<string> SearchTexts);
