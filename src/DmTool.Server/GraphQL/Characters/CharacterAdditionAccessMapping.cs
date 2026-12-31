using DmTool.Application.Characters;

namespace DmTool.Server.GraphQL.Characters;

public static class CharacterAdditionAccessMapping
{
    public static CharacterAdditionAccessModel ToModel(this CharacterAdditionAccess access) =>
        access switch
        {
            CharacterAdditionAccess.None => CharacterAdditionAccessModel.None,
            CharacterAdditionAccess.OwnEntries => CharacterAdditionAccessModel.OwnEntries,
            CharacterAdditionAccess.All => CharacterAdditionAccessModel.All,
            _ => throw new ArgumentOutOfRangeException(nameof(access), access, null),
        };
}
