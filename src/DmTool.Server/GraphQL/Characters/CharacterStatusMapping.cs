using DmTool.Domain.Characters;

namespace DmTool.Server.GraphQL.Characters;

internal static class CharacterStatusMapping
{
    public static CharacterStatusModel ToModel(this CharacterStatus status) =>
        status switch
        {
            CharacterStatus.Draft => CharacterStatusModel.Draft,
            CharacterStatus.Active => CharacterStatusModel.Active,
            CharacterStatus.Dead => CharacterStatusModel.Dead,
            CharacterStatus.Retired => CharacterStatusModel.Retired,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };

    public static CharacterStatus ToDomain(this CharacterStatusModel status) =>
        status switch
        {
            CharacterStatusModel.Draft => CharacterStatus.Draft,
            CharacterStatusModel.Ready or CharacterStatusModel.Active => CharacterStatus.Active,
            CharacterStatusModel.Dead => CharacterStatus.Dead,
            CharacterStatusModel.Retired => CharacterStatus.Retired,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
        };
}
