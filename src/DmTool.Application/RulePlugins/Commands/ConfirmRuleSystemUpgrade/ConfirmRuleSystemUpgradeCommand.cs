using DmTool.Application.Campaigns;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.RulePlugins.Commands.ConfirmRuleSystemUpgrade;

public sealed record ConfirmRuleSystemUpgradeCommand(CampaignId CampaignId) : ICommand<CampaignResponse>;
