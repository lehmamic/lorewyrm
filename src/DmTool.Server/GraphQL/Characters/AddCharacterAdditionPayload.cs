using DmTool.Application.Characters.Commands.AddCharacterAddition;

namespace DmTool.Server.GraphQL.Characters;

public sealed record AddCharacterAdditionPayload(
    CharacterModel Character,
    [property: GraphQLDescription("False when the roll of the way failed: the entry is not added, the character shows what it lost.")]
    bool IsAdded)
{
    public static AddCharacterAdditionPayload From(CharacterAdditionAttemptResponse response) =>
        new(CharacterModel.From(response.Character), response.IsAdded);
}
