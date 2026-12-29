using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins;

public sealed class RulePluginSelection(IRulePluginRepository plugins, PluginUpdatePolicy updates)
{
    internal async Task<int> LatestMajorAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        updates.LatestMajor(await plugins.ListBySystemAsync(systemId, cancellationToken));

    internal async Task<int> PlayableMajorAsync(RuleSystemId systemId, int major, CancellationToken cancellationToken) =>
        updates.PlayableMajor(await plugins.ListBySystemAsync(systemId, cancellationToken), major);

    internal async Task<(RulePlugin? Current, RulePlugin? Pending)> ResolveForAsync(
        Campaign campaign, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(campaign.RuleSystemId, cancellationToken);

        return (
            updates.Resolve(installed, campaign.RuleSystemMajor),
            updates.PendingUpgrade(installed, campaign.RuleSystemMajor));
    }

    internal async Task<RulePlugin?> ResolveAsync(
        RuleSystemId systemId, Campaign? campaign, CancellationToken cancellationToken) =>
        campaign?.RuleSystemId == systemId
            ? (await ResolveForAsync(campaign, cancellationToken)).Current
            : (await ResolveLatestForSystemAsync(systemId, cancellationToken)).Plugin;

    internal async Task<(ClientRulePlugin Current, RulePlugin? Pending)> ResolveForClientAsync(
        Campaign campaign, PluginCompatibility? client, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(campaign.RuleSystemId, cancellationToken);

        return (
            ClientRulePlugin.Resolve(updates, installed, campaign.RuleSystemMajor, client),
            updates.PendingUpgrade(installed, campaign.RuleSystemMajor));
    }

    internal async Task<(RulePlugin? Plugin, int Major)> ResolveLatestForSystemAsync(
        RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(systemId, cancellationToken);
        var major = updates.LatestMajor(installed);

        return (updates.Resolve(installed, major), major);
    }

    internal async Task<RulePlugin?> ResolveMajorAsync(
        RuleSystemId systemId, int major, CancellationToken cancellationToken) =>
        updates.Resolve(await plugins.ListBySystemAsync(systemId, cancellationToken), major);

    internal async Task<IReadOnlyList<RulePlugin>> ResolveEveryMajorAsync(
        RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(systemId, cancellationToken);

        return
        [
            .. installed.Select(plugin => plugin.Manifest.Version.MajorLine)
                .Distinct()
                .Order()
                .Select(major => updates.Resolve(installed, major))
                .OfType<RulePlugin>(),
        ];
    }

    internal async Task<ClientRulePlugin> ResolveMajorForClientAsync(
        RuleSystemId systemId, int major, PluginCompatibility? client, CancellationToken cancellationToken) =>
        ClientRulePlugin.Resolve(updates, await plugins.ListBySystemAsync(systemId, cancellationToken), major, client);

    internal async Task<RulePlugin?> FindUpgradeAsync(
        RuleSystemId systemId, int major, CancellationToken cancellationToken) =>
        updates.PendingUpgrade(await plugins.ListBySystemAsync(systemId, cancellationToken), major);
}
