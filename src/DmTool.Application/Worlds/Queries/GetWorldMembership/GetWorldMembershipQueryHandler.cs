using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Worlds.Queries.GetWorldMembership;

public sealed class GetWorldMembershipQueryHandler(
    IWorldRepository worlds,
    IUserRepository users,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetWorldMembershipQuery, WorldMembershipResponse>
{
    public async ValueTask<WorldMembershipResponse> Handle(
        GetWorldMembershipQuery query, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(query.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.View);

        var canManage = policy.Can(world.Members, WorldPermission.ManageMembers);
        var invitations = canManage ? world.Invitations.Open : [];
        UserId[] members = [world.Members.Owner, .. world.Members.Contributors];
        var people = (await users.FindByIdsAsync(
                [.. members.Concat(invitations.Select(invitation => invitation.Invitee.UserId).OfType<UserId>()).Distinct()],
                cancellationToken))
            .ToDictionary(user => user.Id);

        return new WorldMembershipResponse(
            [
                .. members
                    .Select(id => new WorldMemberResponse(
                        id.Value,
                        people.GetValueOrDefault(id)?.DisplayName,
                        canManage ? people.GetValueOrDefault(id)?.Email : null,
                        id == world.Members.Owner ? WorldRole.Owner : WorldRole.Contributor,
                        id == currentUser.Id))
                    .OrderBy(member => member.Role)
                    .ThenBy(member => member.DisplayName, StringComparer.CurrentCultureIgnoreCase),
            ],
            [
                .. invitations
                    .OrderBy(invitation => invitation.InvitedAt)
                    .Select(invitation => new WorldInvitationResponse(
                        invitation.Id.Value,
                        invitation.Token.Value,
                        invitation.Invitee.UserId is { } user
                            ? people.GetValueOrDefault(user)?.DisplayName
                            : invitation.Invitee.Name,
                        invitation.Invitee.Email,
                        invitation.InvitedAt)),
            ],
            canManage);
    }
}
