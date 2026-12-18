using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Books;

internal sealed record BookLicenseDocument(BookLicenseId Id, UserId UserId, string BookId, UserId AssignedBy, Instant AssignedAt)
{
    public const string CollectionName = "bookLicenses";

    public static BookLicenseDocument From(BookLicense license) =>
        new(license.Id, license.UserId, license.BookId.Value, license.AssignedBy, license.AssignedAt);

    public BookLicense ToLicense() =>
        new(Id, UserId, Domain.Compendium.BookId.From(BookId), AssignedBy, AssignedAt);
}
