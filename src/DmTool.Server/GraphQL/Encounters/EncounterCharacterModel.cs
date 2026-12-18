using DmTool.Application.Encounters;
using DmTool.Domain.Characters;
using DmTool.Server.GraphQL.Characters;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("EncounterCharacter")]
public sealed record EncounterCharacterModel(
    [property: ID("Character")] CharacterId CharacterId, string? Name, int Level, CharacterStatusModel Status, bool TakesPart)
{
    public static EncounterCharacterModel From(EncounterCharacterResponse character) =>
        new(
            Domain.Characters.CharacterId.From(character.CharacterId),
            character.Name,
            character.Level,
            character.Status.ToModel(),
            character.TakesPart);
}
