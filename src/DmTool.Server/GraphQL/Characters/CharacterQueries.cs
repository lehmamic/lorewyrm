using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[ExtendObjectType<Query>]
internal static partial class CharacterQueries
{
    public static Task<CharacterModel?> GetCharacterAsync(
        [ID("Character")] CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CharacterNode.GetCharacterAsync(id, mediator, cancellationToken);
}
