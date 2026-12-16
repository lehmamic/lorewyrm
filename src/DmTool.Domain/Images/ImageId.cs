using Vogen;

namespace DmTool.Domain.Images;

[ValueObject<Guid>]
public readonly partial struct ImageId
{
    public static ImageId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("An image id must not be empty.") : Validation.Ok;
}
