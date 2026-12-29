using Vogen;

namespace DmTool.Domain.Cleanups;

[ValueObject<Guid>]
public readonly partial struct CleanupId
{
    public static CleanupId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A cleanup id must not be empty.") : Validation.Ok;
}
