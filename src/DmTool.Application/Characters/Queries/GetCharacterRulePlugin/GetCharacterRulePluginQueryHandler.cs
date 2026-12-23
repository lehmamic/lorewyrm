using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed class GetCharacterRulePluginQueryHandler(
    ICharacterRepository characters,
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
        var character = await characters.LoadLiveAsync(query.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);

        var plugin = await rules.ResolveForClientAsync(character, campaign, query.Client, cancellationToken);

        return new CharacterRulePluginResponse(
            plugin.ForClient?.ToResponse(),
            plugin.NeedsClientUpdate,
            plugin.Latest is { } latest
            && await IsOutdatedAsync(character, campaign, latest, cancellationToken));
    }

    private async Task<bool> IsOutdatedAsync(
        Character character, Campaign? campaign, RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (character.Calculation is not { } calculation)
        {
            return true;
        }

        var dependsOnPacks = calculation.PluginVersion == plugin.Manifest.Version.Value && calculation.ContentPacks is { Count: > 0 };
        return calculation.IsOutdated(plugin, dependsOnPacks ? await packs.ListAsync(cancellationToken) : [])
            || await options.UsesOtherLayersAsync(character, campaign, calculation, cancellationToken);
    }
}
