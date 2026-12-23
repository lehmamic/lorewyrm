using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignMemberRole;

public sealed class ChangeCampaignMemberRoleCommandHandler(
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<ChangeCampaignMemberRoleCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(ChangeCampaignMemberRoleCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.ManageMembers);

        campaign.ChangeMemberRole(command.UserId, command.Role, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
