using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterKeptChoices;

public sealed class GetCharacterKeptChoicesQueryHandler(
    CharacterLoader loader, CharacterRules rules, IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterKeptChoicesQuery, string?>
{
    public async ValueTask<string?> Handle(GetCharacterKeptChoicesQuery query, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(query.CharacterId, policy, cancellationToken);

        return character.State is { } finished
               && (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin is { } plugin
               && PluginRuleOptions.Of(plugin.Pack, character, campaign).Count > 0
            ? CharacterState.KeptOf(finished, PluginWorkflow.FindCreate(plugin.Pack))
            : null;
    }
}
