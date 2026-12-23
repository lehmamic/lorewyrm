using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

internal static class RequiredRulePlugin
{
    public static RulePlugin Require(this RulePlugin? plugin, Campaign campaign) =>
        plugin ?? throw new RulePluginMissingException(campaign.RuleSystemId, campaign.RuleSystemMajor);
}
