using Vogen;

namespace DmTool.Domain.Characters;

[ValueObject<Guid>]
public readonly partial struct CharacterSecretId
{
    public static CharacterSecretId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A character secret id must not be empty.") : Validation.Ok;
}
