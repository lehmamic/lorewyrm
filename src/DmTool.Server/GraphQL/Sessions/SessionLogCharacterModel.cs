using DmTool.Application.Sessions;
using DmTool.Domain.Characters;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionLogCharacter")]
public sealed record SessionLogCharacterModel([property: ID("Character")] CharacterId CharacterId, string Name)
{
    public static SessionLogCharacterModel From(SessionReferenceResponse character) =>
        new(Domain.Characters.CharacterId.From(character.Id), character.Name);
}
