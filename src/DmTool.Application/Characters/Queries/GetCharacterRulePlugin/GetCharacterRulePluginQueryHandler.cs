using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed class GetCharacterRulePluginQueryHandler(
    CharacterLoader loader,
    IContentPackRepository packs,
    CharacterRules rules,
    CharacterAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterRulePluginQuery, CharacterRulePluginResponse>
{
    public async ValueTask<CharacterRulePluginResponse> Handle(
        GetCharacterRulePluginQuery query, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(query.CharacterId, policy, cancellationToken);

        var plugin = await rules.ResolveForClientAsync(character, campaign, query.Client, cancellationToken);

        var upgrade = campaign is null && access.IsOwner(character)
            ? await rules.FindUpgradeAsync(character, cancellationToken)
            : null;

        return new CharacterRulePluginResponse(
            plugin.ForClient?.ToResponse(),
            plugin.NeedsClientUpdate,
            character.MigrationHold is null
            && plugin.Latest is { } latest
            && await IsOutdatedAsync(character.Calculation, latest, cancellationToken),
            upgrade is null
                ? null
                : new RuleSystemUpgradeResponse(
                    plugin.Latest?.Manifest.Version.Value,
                    upgrade.Manifest.Version.Value,
                    upgrade.Manifest.Version.MajorLine));
    }

    private async Task<bool> IsOutdatedAsync(
        CharacterCalculation? calculation, RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (calculation is null)
        {
            return true;
        }

        var dependsOnPacks = calculation.PluginVersion == plugin.Manifest.Version.Value && calculation.ContentPacks is { Count: > 0 };

        return calculation.IsOutdated(plugin, dependsOnPacks ? await packs.ListAsync(cancellationToken) : []);
    }
}
