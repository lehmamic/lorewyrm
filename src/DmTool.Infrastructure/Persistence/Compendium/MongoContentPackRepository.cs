using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;
using MongoDB.Driver.Linq;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoContentPackRepository(IMongoDatabase database) : IContentPackRepository
{
    private readonly IMongoCollection<ContentPackDocument> _packs =
        database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName);

    private readonly IMongoCollection<CompendiumEntryDocument> _entries =
        database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);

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

    public async Task<IReadOnlyDictionary<BookId, int>> CountEntriesBySourceAsync(CancellationToken cancellationToken)
    {
        var counts = await _entries.AsQueryable()
            .Where(entry => entry.SearchViews!.Any())
            .Select(entry => new { entry.SystemId, Sources = entry.SearchViews!.Select(view => view.Source).Distinct() })
            .SelectMany(entry => entry.Sources, (entry, source) => new { entry.SystemId, Source = source })
            .GroupBy(entry => entry)
            .Select(group => new { group.Key.SystemId, group.Key.Source, Count = group.Count() })
            .ToListAsync(cancellationToken);

        return counts.ToDictionary(
            count => BookId.Of(RuleSystemId.From(count.SystemId), count.Source), count => count.Count);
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

    public Task DeleteAsync(ContentPackId id, CancellationToken cancellationToken)
    {
        var value = id.Value;
        return _packs.DeleteOneAsync(pack => pack.Id == value, cancellationToken);
    }
}
