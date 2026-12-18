using DmTool.Application.Worlds;

namespace DmTool.Server.GraphQL.Worlds;

[GraphQLName("WorldMembership")]
public sealed record WorldMembershipModel(
    IReadOnlyList<WorldMemberModel> Members, IReadOnlyList<WorldInvitationModel> Invitations, bool ViewerCanManage)
{
    public static WorldMembershipModel From(WorldMembershipResponse membership) =>
        new(
            [.. membership.Members.Select(WorldMemberModel.From)],
            [.. membership.Invitations.Select(WorldInvitationModel.From)],
            membership.ViewerCanManage);
}
