using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Tests;

internal sealed class InMemoryBookLicenseRepository : IBookLicenseRepository
{
    private readonly Dictionary<(UserId, BookId), BookLicense> _licenses = [];

    public IReadOnlyCollection<BookLicense> All => _licenses.Values;

    public Task<IReadOnlyList<BookLicense>> ListByUsersAsync(
        IReadOnlyCollection<UserId> userIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookLicense>>([.. _licenses.Values.Where(license => userIds.Contains(license.UserId))]);

    public Task<IReadOnlyList<BookLicense>> ListByBooksAsync(
        IReadOnlyCollection<BookId> bookIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookLicense>>([.. _licenses.Values.Where(license => bookIds.Contains(license.BookId))]);

    public Task AddAsync(BookLicense license, CancellationToken cancellationToken)
    {
        _licenses.TryAdd((license.UserId, license.BookId), license);
        return Task.CompletedTask;
    }

    public Task RemoveAsync(UserId userId, BookId bookId, CancellationToken cancellationToken)
    {
        _licenses.Remove((userId, bookId));
        return Task.CompletedTask;
    }
}
