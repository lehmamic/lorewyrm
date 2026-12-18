using Vogen;

namespace DmTool.Domain.Sessions;

[ValueObject<Guid>]
public readonly partial struct PrepTaskId
{
    public static PrepTaskId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A prep task id must not be empty.") : Validation.Ok;
}
