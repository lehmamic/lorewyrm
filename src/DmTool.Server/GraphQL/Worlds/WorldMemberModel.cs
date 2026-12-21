using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Worlds;

[GraphQLName("WorldMember")]
public sealed record WorldMemberModel(
    [property: ID("User")] UserId UserId,
    string? DisplayName,
    string? Email,
    WorldRole Role,
    bool IsViewer,
    bool IsInherited,
    IReadOnlyList<WorldMemberCampaignModel> Campaigns)
{
    public static WorldMemberModel From(WorldMemberResponse member) =>
        new(
            Domain.Users.UserId.From(member.UserId),
            member.DisplayName,
            member.Email,
            member.Role,
            member.IsViewer,
            member.IsInherited,
            [.. member.Campaigns.Select(WorldMemberCampaignModel.From)]);
}
