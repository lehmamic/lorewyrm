using DmTool.Application.Invitations;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;

namespace DmTool.Server.GraphQL.Invitations;

[GraphQLName("Invitation")]
public sealed record InvitationModel(
    string Token,
    InvitationKind Kind,
    [property: ID("Campaign")] CampaignId? CampaignId,
    [property: ID("World")] WorldId? WorldId,
    string TargetName,
    CampaignRole? Role,
    string? InvitedBy,
    bool ViewerIsMember)
{
    public static InvitationModel From(InvitationResponse invitation) =>
        new(
            invitation.Token,
            invitation.Kind,
            invitation.Kind == InvitationKind.Campaign ? Domain.Campaigns.CampaignId.From(invitation.TargetId) : null,
            invitation.Kind == InvitationKind.World ? Domain.Worlds.WorldId.From(invitation.TargetId) : null,
            invitation.TargetName,
            invitation.Role,
            invitation.InvitedBy,
            invitation.ViewerIsMember);
}
