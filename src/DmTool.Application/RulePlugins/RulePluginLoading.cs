using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins;

internal static class RulePluginLoading
{
    public static async Task<int> LatestMajorAsync(
        this IRulePluginRepository plugins, RuleSystemId systemId, CancellationToken cancellationToken) =>
        PluginUpdatePolicy.LatestMajor(await plugins.ListBySystemAsync(systemId, cancellationToken));

    public static async Task<(RulePlugin? Current, RulePlugin? Pending)> ResolveForAsync(
        this IRulePluginRepository plugins, Campaign campaign, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(campaign.RuleSystemId, cancellationToken);

        return (
            PluginUpdatePolicy.Resolve(installed, campaign.RuleSystemMajor),
            PluginUpdatePolicy.PendingUpgrade(installed, campaign.RuleSystemMajor));
    }

    public static async Task<(ClientRulePlugin Current, RulePlugin? Pending)> ResolveForClientAsync(
        this IRulePluginRepository plugins,
        Campaign campaign,
        PluginCompatibility? client,
        CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(campaign.RuleSystemId, cancellationToken);

        return (
            ClientRulePlugin.Resolve(installed, campaign.RuleSystemMajor, client),
            PluginUpdatePolicy.PendingUpgrade(installed, campaign.RuleSystemMajor));
    }

    public static async Task<(RulePlugin? Plugin, int Major)> ResolveLatestForSystemAsync(
        this IRulePluginRepository plugins, RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(systemId, cancellationToken);
        var major = PluginUpdatePolicy.LatestMajor(installed);

        return (PluginUpdatePolicy.Resolve(installed, major), major);
    }

    public static RulePlugin Require(this RulePlugin? plugin, Campaign campaign) =>
        plugin ?? throw new RulePluginMissingException(campaign.RuleSystemId, campaign.RuleSystemMajor);
}
