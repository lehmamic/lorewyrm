using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed class GetCharacterRulePluginQueryHandler(
    CharacterLoader loader,
    IContentPackRepository packs,
    CharacterOptions options,
    CharacterRules rules,
    CharacterAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterRulePluginQuery, CharacterRulePluginResponse>
{
    public async ValueTask<CharacterRulePluginResponse> Handle(
        GetCharacterRulePluginQuery query, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForReadAsync(query.CharacterId, policy, cancellationToken);

        var plugin = await rules.ResolveForClientAsync(character, campaign, query.Client, cancellationToken);

        var upgrade = campaign is null && access.IsOwner(character)
            ? await rules.FindUpgradeAsync(character, cancellationToken)
            : null;

        return new CharacterRulePluginResponse(
            plugin.ForClient?.ToResponse(),
            plugin.NeedsClientUpdate,
            character.MigrationHold is null
            && plugin.Latest is { } latest
            && await IsOutdatedAsync(character, campaign, latest, cancellationToken),
            upgrade is null
                ? null
                : new RuleSystemUpgradeResponse(
                    plugin.Latest?.Manifest.Version.Value,
                    upgrade.Manifest.Version.Value,
                    upgrade.Manifest.Version.MajorLine));
    }

    private async Task<bool> IsOutdatedAsync(
        Character character, Campaign? campaign, RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (character.Calculation is not { } calculation)
        {
            return true;
        }

        var dependsOnPacks = calculation.PluginVersion == plugin.Manifest.Version.Value && calculation.ContentPacks is not null;
        return calculation.IsOutdated(plugin, dependsOnPacks ? await packs.ListAsync(cancellationToken) : [])
            || await options.UsesOtherLayersAsync(character, campaign, calculation, cancellationToken);
    }
}
