using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaign;

public sealed class RestoreCampaignCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<RestoreCampaignCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(RestoreCampaignCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.Delete);

        var world = await worlds.LoadAsync(campaign.WorldId, cancellationToken);
        campaign.Restore(world, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
