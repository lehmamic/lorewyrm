using Vogen;

namespace DmTool.Domain.Worlds;

[ValueObject<Guid>]
public readonly partial struct WorldId
{
    public static WorldId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A world id must not be empty.") : Validation.Ok;
}
