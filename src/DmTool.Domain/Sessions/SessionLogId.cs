using Vogen;

namespace DmTool.Domain.Sessions;

[ValueObject<Guid>]
public readonly partial struct SessionLogId
{
    public static SessionLogId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A session log id must not be empty.") : Validation.Ok;
}
