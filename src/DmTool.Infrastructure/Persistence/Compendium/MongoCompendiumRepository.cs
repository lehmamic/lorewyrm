using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoCompendiumRepository(IMongoDatabase database) : ICompendiumRepository
{
    private const int WriteBatchSize = 500;

    private readonly IMongoCollection<CompendiumEntryDocument> _entries =
        database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);

    public async Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken)
    {
        var filters = Builders<CompendiumEntryDocument>.Filter;
        var system = search.SystemId.Value;
        var books = search.Access.OpenSourcesOf(search.SystemId).ToArray();
        var filter = filters.Where(entry => entry.SystemId == system && entry.RemovedAt == null)
                     & filters.Where(entry =>
                         entry.Sources.Any(source => source.Kind == SourceKind.Srd || books.Contains(source.Source))
                         || entry.Variants.Any(variant => variant.Kind == SourceKind.Srd || books.Contains(variant.Source)));

        if (search.Types.Count > 0)
        {
            var types = search.Types.ToArray();
            filter &= filters.Where(entry => types.Contains(entry.Type));
        }

        if (search.Text is { } text)
        {
            var normalized = CompendiumEntryDocument.Normalize(text);
            filter &= filters.Where(entry => entry.SearchText.Contains(normalized));
        }

        var total = await _entries.CountDocumentsAsync(filter, cancellationToken: cancellationToken);
        var documents = await _entries.Find(filter)
            .SortBy(entry => entry.Id)
            .Skip(search.Skip)
            .Limit(search.Take)
            .ToListAsync(cancellationToken);

        return new CompendiumPage([.. documents.Select(document => document.ToEntry())], (int)total);
    }

    public async Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var values = ids.Select(id => id.Value).ToArray();
        var documents = await _entries.Find(entry => values.Contains(entry.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public async Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken)
    {
        var pack = packId.Value;
        var documents = await _entries.Find(entry => entry.PackId == pack).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public async Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken)
    {
        Guid? image = imageId.Value;
        var documents = await _entries.Find(entry => entry.ImageId == image).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public async Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken)
    {
        foreach (var batch in entries.Select(CompendiumEntryDocument.From).Chunk(WriteBatchSize))
        {
            await _entries.BulkWriteAsync(
                batch.Select(document => new ReplaceOneModel<CompendiumEntryDocument>(
                    Builders<CompendiumEntryDocument>.Filter.Where(entry => entry.Id == document.Id), document)
                {
                    IsUpsert = true,
                }),
                new BulkWriteOptions { IsOrdered = false },
                cancellationToken);
        }
    }
}
