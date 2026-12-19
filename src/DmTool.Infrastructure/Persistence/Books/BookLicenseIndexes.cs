using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Books;

internal sealed class BookLicenseIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var licenses = database.GetCollection<BookLicenseDocument>(BookLicenseDocument.CollectionName);

        await licenses.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<BookLicenseDocument>(
                    Builders<BookLicenseDocument>.IndexKeys
                        .Ascending(license => license.UserId)
                        .Ascending(license => license.BookId),
                    new CreateIndexOptions { Name = "user_book_unique", Unique = true }),
                new CreateIndexModel<BookLicenseDocument>(
                    Builders<BookLicenseDocument>.IndexKeys.Ascending(license => license.BookId),
                    new CreateIndexOptions { Name = "book" }),
            ],
            cancellationToken);
    }
}
