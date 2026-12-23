using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaignMember;

public sealed class RestoreCampaignMemberCommandHandler(
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<RestoreCampaignMemberCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(RestoreCampaignMemberCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.ManageMembers);

        campaign.RestoreMember(command.UserId, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
