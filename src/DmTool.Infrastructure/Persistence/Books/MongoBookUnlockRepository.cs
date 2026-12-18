using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Books;

internal sealed class MongoBookUnlockRepository(IMongoDatabase database) : IBookUnlockRepository
{
    private readonly IMongoCollection<BookUnlockDocument> _unlocks =
        database.GetCollection<BookUnlockDocument>(BookUnlockDocument.CollectionName);

    public async Task<IReadOnlyList<BookUnlock>> ListByCampaignAsync(
        CampaignId campaignId, CancellationToken cancellationToken)
    {
        var documents = await _unlocks.Find(unlock => unlock.CampaignId == campaignId).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToUnlock())];
    }

    public async Task AddAsync(BookUnlock unlock, CancellationToken cancellationToken)
    {
        try
        {
            await _unlocks.InsertOneAsync(BookUnlockDocument.From(unlock), cancellationToken: cancellationToken);
        }
        catch (MongoWriteException exception)
            when (exception.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            // Adding is idempotent: the first record stays.
        }
    }

    public Task RemoveAsync(
        CampaignId campaignId, BookId bookId, UserId unlockedBy, CancellationToken cancellationToken)
    {
        var book = bookId.Value;
        return _unlocks.DeleteOneAsync(
            unlock => unlock.CampaignId == campaignId && unlock.BookId == book && unlock.UnlockedBy == unlockedBy,
            cancellationToken);
    }
}
