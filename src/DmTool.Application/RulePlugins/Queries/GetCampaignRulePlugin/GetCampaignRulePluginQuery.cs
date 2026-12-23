using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetCampaignRulePlugin;

public sealed record GetCampaignRulePluginQuery(CampaignId CampaignId, PluginCompatibility? Client = null)
    : IQuery<CampaignRulePluginResponse>;
