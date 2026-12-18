using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoContentPackRepository(IMongoDatabase database) : IContentPackRepository
{
    private readonly IMongoCollection<ContentPackDocument> _packs =
        database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName);

    public async Task<ContentPack?> FindByIdAsync(ContentPackId id, CancellationToken cancellationToken)
    {
        var value = id.Value;
        var document = await _packs.Find(pack => pack.Id == value).FirstOrDefaultAsync(cancellationToken);
        return document?.ToPack();
    }

    public async Task<IReadOnlyList<ContentPack>> ListAsync(CancellationToken cancellationToken)
    {
        var documents = await _packs.Find(_ => true).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToPack())];
    }

    public Task SaveAsync(ContentPack pack, CancellationToken cancellationToken)
    {
        var document = ContentPackDocument.From(pack);
        return _packs.ReplaceOneAsync(
            existing => existing.Id == document.Id,
            document,
            new ReplaceOptions { IsUpsert = true },
            cancellationToken);
    }
}
