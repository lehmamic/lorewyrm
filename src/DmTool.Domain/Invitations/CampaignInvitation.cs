using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Invitations;

public sealed record CampaignInvitation(
    InvitationId Id, InvitationToken Token, Invitee Invitee, CampaignRole Role, UserId InvitedBy, Instant InvitedAt)
    : Invitation(Id, Token, Invitee, InvitedBy, InvitedAt);
