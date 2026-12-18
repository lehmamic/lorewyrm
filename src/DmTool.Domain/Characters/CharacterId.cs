using Vogen;

namespace DmTool.Domain.Characters;

[ValueObject<Guid>]
public readonly partial struct CharacterId
{
    public static CharacterId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A character id must not be empty.") : Validation.Ok;
}
