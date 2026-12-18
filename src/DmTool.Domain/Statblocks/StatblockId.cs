using Vogen;

namespace DmTool.Domain.Statblocks;

[ValueObject<Guid>]
public readonly partial struct StatblockId
{
    public static StatblockId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A stat block id must not be empty.") : Validation.Ok;
}
