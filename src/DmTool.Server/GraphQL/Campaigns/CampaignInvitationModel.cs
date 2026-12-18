using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Invitations;
using NodaTime;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("CampaignInvitation")]
public sealed record CampaignInvitationModel(
    [property: ID("Invitation")] InvitationId InvitationId,
    string Token,
    string? Name,
    string? Email,
    CampaignRole Role,
    Instant InvitedAt)
{
    public static CampaignInvitationModel From(CampaignInvitationResponse invitation) =>
        new(
            Domain.Invitations.InvitationId.From(invitation.Id),
            invitation.Token,
            invitation.Name,
            invitation.Email,
            invitation.Role,
            invitation.InvitedAt);
}
