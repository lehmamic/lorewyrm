using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed class GetCharacterRulePluginQueryHandler(
    ICharacterRepository characters,
    IContentPackRepository packs,
    CharacterRules rules,
    CharacterAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterRulePluginQuery, CharacterRulePluginResponse>
{
    public async ValueTask<CharacterRulePluginResponse> Handle(
        GetCharacterRulePluginQuery query, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(query.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);

        var plugin = await rules.ResolveForClientAsync(character, campaign, query.Client, cancellationToken);

        return new CharacterRulePluginResponse(
            plugin.ForClient?.ToResponse(),
            plugin.NeedsClientUpdate,
            plugin.Latest is { } latest
            && await IsOutdatedAsync(character.Calculation, latest.Manifest.Version, cancellationToken));
    }

    private async Task<bool> IsOutdatedAsync(
        CharacterCalculation? calculation, PluginVersion plugin, CancellationToken cancellationToken)
    {
        if (calculation is null)
        {
            return true;
        }

        var dependsOnPacks = calculation.PluginVersion == plugin.Value && calculation.ContentPacks is { Count: > 0 };
        var installed = dependsOnPacks
            ? await packs.ListVersionsAsync(cancellationToken)
            : new Dictionary<ContentPackId, string>();

        return calculation.IsOutdated(plugin, installed);
    }
}
