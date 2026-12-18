using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed class BookLicense : Entity<BookLicenseId>
{
    public BookLicense(BookLicenseId id, UserId userId, BookId bookId, UserId assignedBy, Instant assignedAt)
    {
        Id = id;
        UserId = userId;
        BookId = bookId;
        AssignedBy = assignedBy;
        AssignedAt = assignedAt;
    }

    public UserId UserId { get; }

    public BookId BookId { get; }

    public UserId AssignedBy { get; }

    public Instant AssignedAt { get; }

    public static BookLicense Assign(UserId user, BookId book, UserId assignedBy, Instant now) =>
        new(BookLicenseId.New(), user, book, assignedBy, now);
}
