using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Invitations;

public sealed record WorldInvitation(
    InvitationId Id, InvitationToken Token, Invitee Invitee, UserId InvitedBy, Instant InvitedAt)
    : Invitation(Id, Token, Invitee, InvitedBy, InvitedAt);
