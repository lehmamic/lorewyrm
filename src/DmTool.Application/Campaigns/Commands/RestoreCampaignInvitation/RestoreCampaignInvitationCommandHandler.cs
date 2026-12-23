using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaignInvitation;

public sealed class RestoreCampaignInvitationCommandHandler(
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<RestoreCampaignInvitationCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(RestoreCampaignInvitationCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.ManageMembers);

        campaign.RestoreInvitation(command.InvitationId, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
