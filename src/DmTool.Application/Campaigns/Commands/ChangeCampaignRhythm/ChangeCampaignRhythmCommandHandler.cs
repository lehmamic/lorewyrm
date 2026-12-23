using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignRhythm;

public sealed class ChangeCampaignRhythmCommandHandler(
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<ChangeCampaignRhythmCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(ChangeCampaignRhythmCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        campaign.ChangeRhythm(command.Rhythm.ToRhythm(), clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
