using System.Diagnostics.CodeAnalysis;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

public sealed class CharacterRules(RulePluginSelection plugins)
{
    public async Task<CharacterRuleSet> ResolveAsync(
        Character character, Campaign? campaign, CancellationToken cancellationToken) =>
        PlaysBy(character, campaign)
            ? await ResolveAsync(campaign, cancellationToken)
            : await ResolveOwnAsync(character, cancellationToken);

    public async Task<ClientRulePlugin> ResolveForClientAsync(
        Character character, Campaign? campaign, PluginCompatibility? client, CancellationToken cancellationToken) =>
        PlaysBy(character, campaign)
            ? (await plugins.ResolveForClientAsync(campaign, client, cancellationToken)).Current
            : await plugins.ResolveMajorForClientAsync(
                character.RuleSystemId, await PlayableMajorAsync(character, cancellationToken), client, cancellationToken);

    public async Task<RulePlugin?> FindUpgradeAsync(Character character, CancellationToken cancellationToken) =>
        await plugins.FindUpgradeAsync(character.RuleSystemId, await PlayableMajorAsync(character, cancellationToken), cancellationToken)
            is { } upgrade
        && !character.RefusedMigrations.Refuses(upgrade.Manifest.Version)
            ? upgrade
            : null;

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

    private async Task<CharacterRuleSet> ResolveOwnAsync(Character character, CancellationToken cancellationToken)
    {
        var major = await PlayableMajorAsync(character, cancellationToken);
        return new CharacterRuleSet(
            character.RuleSystemId, major, await plugins.ResolveMajorAsync(character.RuleSystemId, major, cancellationToken));
    }

    private Task<int> PlayableMajorAsync(Character character, CancellationToken cancellationToken) =>
        plugins.PlayableMajorAsync(character.RuleSystemId, character.StateVersion.MajorLine, cancellationToken);

    internal static bool PlaysBy(Character character, [NotNullWhen(true)] Campaign? campaign) =>
        campaign is not null && campaign.RuleSystemId == character.RuleSystemId;
}
