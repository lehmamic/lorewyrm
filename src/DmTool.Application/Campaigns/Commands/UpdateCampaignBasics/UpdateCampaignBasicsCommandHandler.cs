using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.UpdateCampaignBasics;

public sealed class UpdateCampaignBasicsCommandHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IRulePluginRepository rulePlugins,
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
        var ruleSystemId = RuleSystemMapper.ParseRuleSystemId(command.RuleSystemId);

        campaign.UpdateBasics(
            world,
            command.Kind,
            command.Name,
            command.Pitch,
            ruleSystemId,
            await rulePlugins.LatestMajorAsync(ruleSystemId, cancellationToken),
            command.StartLevel,
            clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return campaign.ToResponse(world, policy);
    }
}
