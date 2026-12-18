using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed class GetCharacterRulePluginQueryHandler(
    ICharacterRepository characters, CharacterRules rules, CharacterAccess access, IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterRulePluginQuery, RulePluginResponse?>
{
    public async ValueTask<RulePluginResponse?> Handle(
        GetCharacterRulePluginQuery query, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(query.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);

        return (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin?.ToResponse();
    }
}
