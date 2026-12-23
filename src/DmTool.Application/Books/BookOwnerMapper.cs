using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Books;

internal static class BookOwnerMapper
{
    public static async Task<IReadOnlyList<BookOwnerResponse>> ToOwnersAsync(
        this IBookLicenseRepository licenses,
        IReadOnlyList<User> users,
        BookCatalog catalog,
        CancellationToken cancellationToken)
    {
        var hidden = await catalog.ListOnlyInRetiredPacksAsync(cancellationToken);
        var books = (await licenses.ListByUsersAsync([.. users.Select(user => user.Id)], cancellationToken))
            .Where(license => !hidden.Contains(license.BookId))
            .ToLookup(license => license.UserId, license => license.BookId);

        return [.. users.Select(user => user.ToOwner(books[user.Id]))];
    }

    private static BookOwnerResponse ToOwner(this User user, IEnumerable<BookId> books) =>
        new(
            user.Id.Value,
            user.DisplayName,
            user.Email,
            [.. books.Select(book => book.Value).Order(StringComparer.Ordinal)]);
}
