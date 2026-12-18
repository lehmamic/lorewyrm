using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Invitations;

public abstract record Invitation(
    InvitationId Id, InvitationToken Token, Invitee Invitee, UserId InvitedBy, Instant InvitedAt);
