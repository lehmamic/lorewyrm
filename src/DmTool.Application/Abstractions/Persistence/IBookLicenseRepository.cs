using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public interface IBookLicenseRepository
{
    Task<IReadOnlyList<BookLicense>> ListByUsersAsync(
        IReadOnlyCollection<UserId> userIds, CancellationToken cancellationToken);

    Task<IReadOnlyList<BookLicense>> ListByBooksAsync(
        IReadOnlyCollection<BookId> bookIds, CancellationToken cancellationToken);

    Task AddAsync(BookLicense license, CancellationToken cancellationToken);

    Task RemoveAsync(UserId userId, BookId bookId, CancellationToken cancellationToken);
}
