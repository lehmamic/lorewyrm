using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaign;

public sealed class RestoreCampaignCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreCampaignCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(RestoreCampaignCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.Delete);

        var world = await worlds.LoadAsync(campaign.WorldId, cancellationToken);

        if (world.IsDeleted)
        {
            throw new DomainException("Restore the world of this campaign first.");
        }

        campaign.Restore(clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.ToResponse(world, policy);
    }
}
