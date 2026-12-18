using Vogen;

namespace DmTool.Domain.Sessions;

[ValueObject<Guid>]
public readonly partial struct FighterId
{
    public static FighterId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A fighter id must not be empty.") : Validation.Ok;
}
