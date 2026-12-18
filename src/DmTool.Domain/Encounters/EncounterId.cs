using Vogen;

namespace DmTool.Domain.Encounters;

[ValueObject<Guid>]
public readonly partial struct EncounterId
{
    public static EncounterId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("An encounter id must not be empty.") : Validation.Ok;
}
