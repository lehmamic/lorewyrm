using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<Guid>]
public readonly partial struct BookUnlockId
{
    public static BookUnlockId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A book unlock id must not be empty.") : Validation.Ok;
}
