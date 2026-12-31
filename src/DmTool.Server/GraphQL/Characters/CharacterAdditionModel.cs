using DmTool.Application.Characters;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterAddition")]
[GraphQLDescription("An entry given to a finished character outside its choices.")]
public sealed record CharacterAdditionModel(
    string EntryId,
    [property: GraphQLDescription("The role of the addition kind, as CharacterEntry.as of the plugin API.")] string? Role,
    string? Note,
    [property: GraphQLDescription("False when the owner added it without the rights of a game master.")] bool IsFromGameMaster,
    Instant AddedAt)
{
    public static CharacterAdditionModel From(CharacterAdditionResponse addition) =>
        new(addition.EntryId, addition.Role, addition.Note, addition.IsFromGameMaster, addition.AddedAt);
}
