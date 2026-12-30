using Vogen;

namespace DmTool.Domain.Encounters;

[ValueObject<Guid>]
public readonly partial struct HazardId
{
    public static HazardId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A hazard id must not be empty.") : Validation.Ok;
}
