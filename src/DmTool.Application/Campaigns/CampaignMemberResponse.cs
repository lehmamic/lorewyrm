using DmTool.Domain.Authorization;

namespace DmTool.Application.Campaigns;

public sealed record CampaignMemberResponse(
    Guid UserId, string? DisplayName, string? Email, CampaignRole Role, bool IsViewer);
