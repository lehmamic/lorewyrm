using Vogen;

namespace DmTool.Domain.Users;

[ValueObject<Guid>]
public readonly partial struct UserId
{
    public static UserId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A user id must not be empty.") : Validation.Ok;
}
