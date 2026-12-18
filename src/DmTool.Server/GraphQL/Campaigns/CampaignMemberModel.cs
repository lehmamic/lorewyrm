using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("CampaignMember")]
public sealed record CampaignMemberModel(
    [property: ID("User")] UserId UserId, string? DisplayName, string? Email, CampaignRole Role, bool IsViewer)
{
    public static CampaignMemberModel From(CampaignMemberResponse member) =>
        new(Domain.Users.UserId.From(member.UserId), member.DisplayName, member.Email, member.Role, member.IsViewer);
}
