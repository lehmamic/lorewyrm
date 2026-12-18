using DmTool.Application.Authorization;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.GetCharacterRulePlugin;
using DmTool.Application.Characters.Queries.ListLockedOptions;
using DmTool.Domain.Characters;
using DmTool.Server.GraphQL.RulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[Node]
[ObjectType<CharacterModel>]
internal static partial class CharacterNode
{
    [NodeResolver]
    public static async Task<CharacterModel?> GetCharacterAsync(
        CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return CharacterModel.From(await mediator.Send(new GetCharacterQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    [GraphQLDescription("What the character uses and cannot open now. Reads the compendium, so do not select it in lists.")]
    public static async Task<IReadOnlyList<LockedOptionModel>> GetLockedOptionsAsync(
        [Parent] CharacterModel character,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [.. (await mediator.Send(new ListLockedOptionsQuery(character.Id, locale), cancellationToken)).Select(LockedOptionModel.From)];

    [GraphQLDescription("The rule plugin the character is played with. Large, so do not select it in lists.")]
    public static async Task<RulePluginModel?> GetRulePluginAsync(
        [Parent] CharacterModel character, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new GetCharacterRulePluginQuery(character.Id), cancellationToken) is { } plugin
            ? RulePluginModel.From(plugin)
            : null;
}
