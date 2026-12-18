using DmTool.Domain.Authorization;

namespace DmTool.Application.Invitations;

public sealed record InvitationResponse(
    string Token,
    InvitationKind Kind,
    Guid TargetId,
    string TargetName,
    CampaignRole? Role,
    string? InvitedBy,
    bool ViewerIsMember);
