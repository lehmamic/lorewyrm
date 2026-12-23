using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.RemoveCampaignMember;

public sealed class RemoveCampaignMemberCommandHandler(
    ICampaignRepository campaigns,
    IUserRepository users,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<RemoveCampaignMemberCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(RemoveCampaignMemberCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.ManageMembers);

        var removed = await users.FindByIdsAsync([command.UserId], cancellationToken);
        campaign.RemoveMember(command.UserId, removed.SingleOrDefault()?.Email, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
