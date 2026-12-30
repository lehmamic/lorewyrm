using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;
using MongoDB.Driver.Linq;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoContentPackRepository(IMongoDatabase database, ContentPackCache cache) : IContentPackRepository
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
        var keys = await _packs.Find(_ => true)
            .Project(pack => new ContentPackKey(
                pack.Id,
                pack.ContentHash,
                pack.Origin,
                pack.ImportedAt,
                pack.FirstImportedAt,
                pack.Retirement,
                pack.ReleasedByPluginAt))
            .ToListAsync(cancellationToken);
        var kept = cache.Packs;
        var changed = keys.Where(key => !kept.ContainsKey(key)).Select(key => key.Id).ToList();
        if (changed.Count > 0)
        {
            var loaded = await _packs.Find(pack => changed.Contains(pack.Id)).ToListAsync(cancellationToken);
            kept = keys.Where(kept.ContainsKey).Select(key => KeyValuePair.Create(key, kept[key]))
                .Concat(loaded.Select(document => KeyValuePair.Create(ContentPackKey.Of(document), document.ToPack())))
                .ToDictionary();
            cache.Packs = kept;
        }

        var packs = kept.ToDictionary(pack => pack.Key.Id, pack => pack.Value, StringComparer.Ordinal);
        return [.. keys.Select(key => packs.GetValueOrDefault(key.Id)).OfType<ContentPack>()];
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
