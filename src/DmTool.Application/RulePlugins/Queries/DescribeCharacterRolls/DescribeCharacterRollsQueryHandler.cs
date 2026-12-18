using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.DescribeCharacterRolls;

public sealed class DescribeCharacterRollsQueryHandler(
    ICampaignRepository campaigns,
    IRulePluginRepository plugins,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<DescribeCharacterRollsQuery, IReadOnlyList<RollDescriptionResponse>>
{
    public async ValueTask<IReadOnlyList<RollDescriptionResponse>> Handle(
        DescribeCharacterRollsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        campaign.EnsureSameSystem(query.Character);

        var request = JsonSerializer.SerializeToElement(new Dictionary<string, JsonElement> { ["character"] = query.Character });
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var session = await engine.OpenAsync(campaign, plugin, cancellationToken);
        var result = await session.InvokeAsync(
            PluginOperation.DescribeRolls,
            (RulePluginSchemas.RollDescriptionRequest, request),
            RulePluginSchemas.RollDescriptions,
            0,
            query.Locale,
            cancellationToken);

        return RollDescriptionReader.ReadAll(result.Result);
    }
}
