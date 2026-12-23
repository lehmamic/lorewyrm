using System.Diagnostics.CodeAnalysis;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

public sealed class CharacterRules(IRulePluginRepository plugins)
{
    public async Task<CharacterRuleSet> ResolveAsync(
        Character character, Campaign? campaign, CancellationToken cancellationToken) =>
        PlaysBy(character, campaign)
            ? await ResolveAsync(campaign, cancellationToken)
            : await ResolveAsync(character.RuleSystemId, cancellationToken);

    public async Task<ClientRulePlugin> ResolveForClientAsync(
        Character character, Campaign? campaign, PluginCompatibility? client, CancellationToken cancellationToken)
    {
        var installed = await plugins.ListBySystemAsync(character.RuleSystemId, cancellationToken);
        var major = PlaysBy(character, campaign) ? campaign.RuleSystemMajor : PluginUpdatePolicy.LatestMajor(installed);

        return ClientRulePlugin.Resolve(installed, major, client);
    }

    public async Task<PluginVersion> StateVersionForClientAsync(
        Character character, Campaign? campaign, PluginCompatibility? client, CancellationToken cancellationToken) =>
        (await ResolveForClientAsync(character, campaign, client, cancellationToken)).ForClient?.Manifest.Version
        ?? character.StateVersion;

    public async Task<CharacterRuleSet> ResolveAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        return new CharacterRuleSet(campaign.RuleSystemId, campaign.RuleSystemMajor, plugin);
    }

    public async Task<CharacterRuleSet> ResolveAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var (plugin, major) = await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken);
        return new CharacterRuleSet(systemId, major, plugin);
    }

    private static bool PlaysBy(Character character, [NotNullWhen(true)] Campaign? campaign) =>
        campaign is not null && campaign.RuleSystemId == character.RuleSystemId;
}
