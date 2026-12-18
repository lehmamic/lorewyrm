using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Books;

internal sealed class BookUnlockIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var unlocks = database.GetCollection<BookUnlockDocument>(BookUnlockDocument.CollectionName);

        await unlocks.Indexes.CreateOneAsync(
            new CreateIndexModel<BookUnlockDocument>(
                Builders<BookUnlockDocument>.IndexKeys
                    .Ascending(unlock => unlock.CampaignId)
                    .Ascending(unlock => unlock.BookId)
                    .Ascending(unlock => unlock.UnlockedBy),
                new CreateIndexOptions { Name = "campaign_book_user_unique", Unique = true }),
            cancellationToken: cancellationToken);
    }
}
