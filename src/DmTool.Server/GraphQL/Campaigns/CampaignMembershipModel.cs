using DmTool.Application.Campaigns;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("CampaignMembership")]
public sealed record CampaignMembershipModel(
    IReadOnlyList<CampaignMemberModel> Members, IReadOnlyList<CampaignInvitationModel> Invitations, bool ViewerCanManage)
{
    public static CampaignMembershipModel From(CampaignMembershipResponse membership) =>
        new(
            [.. membership.Members.Select(CampaignMemberModel.From)],
            [.. membership.Invitations.Select(CampaignInvitationModel.From)],
            membership.ViewerCanManage);
}
