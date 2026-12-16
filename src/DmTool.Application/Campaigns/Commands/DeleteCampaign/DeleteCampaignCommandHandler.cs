using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.DeleteCampaign;

public sealed class DeleteCampaignCommandHandler(ICampaignRepository campaigns, IAuthorizationPolicy policy, IClock clock)
    : ICommandHandler<DeleteCampaignCommand, CampaignId>
{
    public async ValueTask<CampaignId> Handle(DeleteCampaignCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.Delete);

        campaign.Delete(clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.Id;
    }
}
