using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<Guid>]
public readonly partial struct BookLicenseId
{
    public static BookLicenseId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A book license id must not be empty.") : Validation.Ok;
}
