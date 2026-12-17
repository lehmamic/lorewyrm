using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetCampaignRulePlugin;

public sealed record GetCampaignRulePluginQuery(CampaignId CampaignId) : IQuery<CampaignRulePluginResponse>;
