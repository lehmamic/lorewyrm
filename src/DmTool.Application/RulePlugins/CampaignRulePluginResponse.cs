namespace DmTool.Application.RulePlugins;

public sealed record CampaignRulePluginResponse(
    Guid CampaignId,
    int RuleSystemMajor,
    RulePluginResponse? Plugin,
    RuleSystemUpgradeResponse? PendingUpgrade);
