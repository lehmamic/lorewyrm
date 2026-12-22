using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Worlds.Queries.GetWorldMembership;

public sealed class GetWorldMembershipQueryHandler(
    IWorldRepository worlds,
    ICampaignRepository campaigns,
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
        UserId[] members = [.. world.Members.DirectMembers, .. world.Members.InheritedMembers];
        var visibleCampaigns = (await campaigns.ListByWorldAsync(world.Id, cancellationToken))
            .Where(campaign => canManage || policy.Can(campaign.Members, CampaignPermission.View))
            .OrderBy(campaign => campaign.Name, StringComparer.CurrentCultureIgnoreCase)
            .ToList();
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
                        world.Members.RoleOf(id)!.Value,
                        id == currentUser.Id,
                        !world.Members.IsDirectMember(id),
                        world.Members.IsDirectMember(id) ? [] : CampaignsOf(id)))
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

        IReadOnlyList<WorldMemberCampaignResponse> CampaignsOf(UserId member) =>
        [
            .. visibleCampaigns
                .Where(campaign => world.Members.CampaignsOf(member).Contains(campaign.Id))
                .Select(campaign => new WorldMemberCampaignResponse(campaign.Id.Value, campaign.Name)),
        ];
    }
}
