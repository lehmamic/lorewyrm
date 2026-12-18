using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.GetCampaignMembership;

public sealed class GetCampaignMembershipQueryHandler(
    ICampaignRepository campaigns,
    IUserRepository users,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCampaignMembershipQuery, CampaignMembershipResponse>
{
    public async ValueTask<CampaignMembershipResponse> Handle(
        GetCampaignMembershipQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var canManage = policy.Can(campaign.Members, CampaignPermission.ManageMembers);
        var invitations = canManage ? campaign.Invitations.Open : [];
        UserId[] members = [.. campaign.Members.Roles.Keys];
        var people = (await users.FindByIdsAsync(
                [.. members.Concat(invitations.Select(invitation => invitation.Invitee.UserId).OfType<UserId>()).Distinct()],
                cancellationToken))
            .ToDictionary(user => user.Id);

        return new CampaignMembershipResponse(
            [
                .. members
                    .Select(id => new CampaignMemberResponse(
                        id.Value,
                        people.GetValueOrDefault(id)?.DisplayName,
                        canManage ? people.GetValueOrDefault(id)?.Email : null,
                        campaign.Members.Roles[id],
                        id == currentUser.Id))
                    .OrderBy(member => member.Role)
                    .ThenBy(member => member.DisplayName, StringComparer.CurrentCultureIgnoreCase),
            ],
            [
                .. invitations
                    .OrderBy(invitation => invitation.InvitedAt)
                    .Select(invitation => new CampaignInvitationResponse(
                        invitation.Id.Value,
                        invitation.Token.Value,
                        invitation.Invitee.UserId is { } user
                            ? people.GetValueOrDefault(user)?.DisplayName
                            : invitation.Invitee.Name,
                        invitation.Invitee.Email,
                        invitation.Role,
                        invitation.InvitedAt)),
            ],
            canManage);
    }
}
