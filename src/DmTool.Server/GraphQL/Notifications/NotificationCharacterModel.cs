using DmTool.Application.Notifications;
using DmTool.Domain.Characters;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("NotificationCharacter")]
public sealed record NotificationCharacterModel(
    [property: ID("Character")] CharacterId CharacterId, string? Name, bool IsDeleted)
{
    public static NotificationCharacterModel From(NotificationCharacterResponse character) =>
        new(Domain.Characters.CharacterId.From(character.Id), character.Name, character.IsDeleted);
}
