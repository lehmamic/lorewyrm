using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.UpdateCampaignBasics;

public sealed class UpdateCampaignBasicsCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<UpdateCampaignBasicsCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(
        UpdateCampaignBasicsCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);
        var world = await worlds.LoadAsync(campaign.WorldId, cancellationToken);

        campaign.UpdateBasics(
            world,
            command.Kind,
            command.Name,
            command.Pitch,
            RuleSystemMapper.ParseRuleSystemId(command.RuleSystemId),
            command.StartLevel,
            clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.ToResponse(world, policy);
    }
}
