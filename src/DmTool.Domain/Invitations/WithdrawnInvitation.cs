using NodaTime;

namespace DmTool.Domain.Invitations;

public sealed record WithdrawnInvitation<TInvitation>(TInvitation Invitation, Instant WithdrawnAt)
    where TInvitation : Invitation;
