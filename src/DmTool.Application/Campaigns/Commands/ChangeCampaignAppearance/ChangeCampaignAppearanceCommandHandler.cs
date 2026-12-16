using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignAppearance;

public sealed class ChangeCampaignAppearanceCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    CoverImages coverImages,
    IClock clock)
    : ICommandHandler<ChangeCampaignAppearanceCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(ChangeCampaignAppearanceCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var appearance = await coverImages.ToAppearanceAsync(command.Appearance, campaign.Appearance, cancellationToken);
        campaign.ChangeAppearance(appearance, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.ToResponse(await worlds.LoadAsync(campaign.WorldId, cancellationToken), policy);
    }
}
