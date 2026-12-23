using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Statblocks;

public sealed class StatblockRules(IRulePluginRepository plugins, IRuleEngine engine)
{
    internal async Task<StatblockRuleSet?> FindAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);

        return plugin is not null && StatblockDefinition.Find(plugin.Pack) is { } definition
            ? new StatblockRuleSet(engine, campaign, plugin, definition)
            : null;
    }

    internal async Task<PluginVersion?> FindClientVersionAsync(
        Campaign campaign, PluginCompatibility? client, CancellationToken cancellationToken) =>
        (await plugins.ResolveForClientAsync(campaign, client, cancellationToken)).Current.ForClient?.Manifest.Version;

    internal async Task<StatblockRuleSet> RequireAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var required = plugin.Require(campaign);

        return StatblockDefinition.Find(required.Pack) is { } definition
            ? new StatblockRuleSet(engine, campaign, required, definition)
            : throw new InvalidInputException($"The rule system {campaign.RuleSystemId} has no stat blocks.");
    }
}
