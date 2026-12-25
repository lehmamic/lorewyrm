using Vogen;

namespace DmTool.Domain.Characters;

[ValueObject<Guid>]
public readonly partial struct CharacterAdditionId
{
    public static CharacterAdditionId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("The id of an addition must not be empty.") : Validation.Ok;
}
