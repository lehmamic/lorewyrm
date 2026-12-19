using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Books;

internal sealed class MongoBookLicenseRepository(IMongoDatabase database) : IBookLicenseRepository
{
    private readonly IMongoCollection<BookLicenseDocument> _licenses =
        database.GetCollection<BookLicenseDocument>(BookLicenseDocument.CollectionName);

    public async Task<IReadOnlyList<BookLicense>> ListByUsersAsync(
        IReadOnlyCollection<UserId> userIds, CancellationToken cancellationToken)
    {
        if (userIds.Count == 0)
        {
            return [];
        }

        var ids = userIds.ToArray();
        var documents = await _licenses.Find(license => ids.Contains(license.UserId)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToLicense())];
    }

    public async Task<IReadOnlyList<BookLicense>> ListByBooksAsync(
        IReadOnlyCollection<BookId> bookIds, CancellationToken cancellationToken)
    {
        if (bookIds.Count == 0)
        {
            return [];
        }

        var books = bookIds.Select(book => book.Value).ToArray();
        var documents = await _licenses.Find(license => books.Contains(license.BookId)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToLicense())];
    }

    public async Task AddAsync(BookLicense license, CancellationToken cancellationToken)
    {
        try
        {
            await _licenses.InsertOneAsync(BookLicenseDocument.From(license), cancellationToken: cancellationToken);
        }
        catch (MongoWriteException exception)
            when (exception.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            // Adding is idempotent: the first record stays.
        }
    }

    public Task RemoveAsync(UserId userId, BookId bookId, CancellationToken cancellationToken)
    {
        var book = bookId.Value;
        return _licenses.DeleteOneAsync(license => license.UserId == userId && license.BookId == book, cancellationToken);
    }
}
