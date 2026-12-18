using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class BookSectionIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var sections = database.GetCollection<BookSectionDocument>(BookSectionDocument.CollectionName);
        var keys = Builders<BookSectionDocument>.IndexKeys;

        await sections.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<BookSectionDocument>(
                    keys.Ascending(section => section.SystemId)
                        .Ascending(section => section.Source)
                        .Ascending(section => section.Position),
                    new CreateIndexOptions { Name = "book_position" }),
                new CreateIndexModel<BookSectionDocument>(
                    keys.Ascending(section => section.PackId), new CreateIndexOptions { Name = "pack" }),
                new CreateIndexModel<BookSectionDocument>(
                    keys.Ascending("images.imageId"), new CreateIndexOptions { Name = "image" }),
            ],
            cancellationToken);
    }
}
