using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed class GetCharacterRulePluginQueryHandler(
    ICharacterRepository characters, CharacterRules rules, CharacterAccess access, IAuthorizationPolicy policy)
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
            plugin.Latest is { } latest && character.Calculation?.PluginVersion != latest.Manifest.Version.Value);
    }
}
