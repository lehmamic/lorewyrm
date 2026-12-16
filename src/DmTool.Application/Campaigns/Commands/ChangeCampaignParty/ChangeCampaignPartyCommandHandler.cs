using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignParty;

public sealed class ChangeCampaignPartyCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCampaignPartyCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(ChangeCampaignPartyCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        campaign.ChangeParty(command.Party.ToParty(), clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
