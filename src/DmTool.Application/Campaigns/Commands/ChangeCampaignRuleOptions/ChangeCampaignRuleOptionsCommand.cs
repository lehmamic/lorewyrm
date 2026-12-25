using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignRuleOptions;

public sealed record ChangeCampaignRuleOptionsCommand(CampaignId CampaignId, IReadOnlyList<RuleOptionData> Options)
    : ICommand<CampaignResponse>;
