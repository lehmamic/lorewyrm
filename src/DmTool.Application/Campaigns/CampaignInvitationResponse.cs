using DmTool.Domain.Authorization;
using NodaTime;

namespace DmTool.Application.Campaigns;

public sealed record CampaignInvitationResponse(
    Guid Id, string Token, string? Name, string? Email, CampaignRole Role, Instant InvitedAt);
