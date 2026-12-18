using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.WithdrawCampaignInvitation;

public sealed class WithdrawCampaignInvitationCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<WithdrawCampaignInvitationCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(WithdrawCampaignInvitationCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.ManageMembers);

        campaign.WithdrawInvitation(command.InvitationId, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
