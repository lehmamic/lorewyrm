using DmTool.Application.Characters.Queries.ListMyCharacters;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[ExtendObjectType<Query>]
internal static partial class CharacterQueries
{
    public static Task<CharacterModel?> GetCharacterAsync(
        [ID("Character")] CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CharacterNode.GetCharacterAsync(id, mediator, cancellationToken);

    [GraphQLDescription("The characters of the viewer, across all rule systems and campaigns.")]
    public static async Task<IReadOnlyList<CharacterModel>> GetMyCharactersAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMyCharactersQuery(), cancellationToken)).Select(CharacterModel.From)];
}
