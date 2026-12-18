using DmTool.Application.Authorization;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Domain.Characters;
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
}
