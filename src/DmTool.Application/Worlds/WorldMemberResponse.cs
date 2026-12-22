using DmTool.Domain.Authorization;

namespace DmTool.Application.Worlds;

public sealed record WorldMemberResponse(
    Guid UserId,
    string? DisplayName,
    string? Email,
    WorldRole Role,
    bool IsViewer,
    bool IsInherited,
    IReadOnlyList<WorldMemberCampaignResponse> Campaigns);
