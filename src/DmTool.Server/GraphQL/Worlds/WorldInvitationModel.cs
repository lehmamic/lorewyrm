using DmTool.Application.Worlds;
using DmTool.Domain.Invitations;
using NodaTime;

namespace DmTool.Server.GraphQL.Worlds;

[GraphQLName("WorldInvitation")]
public sealed record WorldInvitationModel(
    [property: ID("Invitation")] InvitationId InvitationId,
    string Token,
    string? Name,
    string? Email,
    Instant InvitedAt)
{
    public static WorldInvitationModel From(WorldInvitationResponse invitation) =>
        new(
            Domain.Invitations.InvitationId.From(invitation.Id),
            invitation.Token,
            invitation.Name,
            invitation.Email,
            invitation.InvitedAt);
}
