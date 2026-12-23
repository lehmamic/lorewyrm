using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignAppearance;

public sealed class ChangeCampaignAppearanceCommandHandler(
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    CoverImages coverImages,
    CampaignResponses responses,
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

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
