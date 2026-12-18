using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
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
        var filter = OpenIn(search.SystemId, search.Access);

        if (search.Types.Count > 0)
        {
            var types = search.Types.ToArray();
            filter &= filters.Where(entry => types.Contains(entry.Type));
        }

        if (search.Text is { } text)
        {
            var normalized = SearchableText.Normalize(text);
            filter &= filters.Where(entry => entry.SearchText.Contains(normalized));
        }

        foreach (var facet in search.Facets ?? [])
        {
            var values = facet.Values
                .Select(value => CompendiumEntryDocument.FacetValue(new EntryFacet(facet.Key, value)))
                .ToArray();
            filter &= filters.Where(entry => entry.FacetValues!.Any(value => values.Contains(value)));
        }

        foreach (var tag in search.Tags ?? [])
        {
            filter &= filters.Where(entry => entry.Tags.Contains(tag));
        }

        if (search.AnyTags is { Count: > 0 })
        {
            var anyTags = search.AnyTags.ToArray();
            filter &= filters.Where(entry => entry.Tags.Any(tag => anyTags.Contains(tag)));
        }

        var language = SearchableText.Language(search.Locale);
        var total = await _entries.CountDocumentsAsync(filter, cancellationToken: cancellationToken);
        var documents = await _entries.Find(filter)
            .SortBy(entry => entry.SortNames![language])
            .ThenBy(entry => entry.Id)
            .Skip(search.Skip)
            .Limit(search.Take)
            .ToListAsync(cancellationToken);

        return new CompendiumPage([.. documents.Select(document => document.ToEntry())], (int)total);
    }

    public async Task<CompendiumCounts> CountAsync(
        RuleSystemId systemId, SourceAccess access, string? facetType, CancellationToken cancellationToken)
    {
        var entries = await _entries.Find(OpenIn(systemId, access))
            .Project(entry => new { entry.Type, entry.FacetValues })
            .ToListAsync(cancellationToken);

        return new CompendiumCounts(
            entries.CountBy(entry => entry.Type).ToDictionary(StringComparer.Ordinal),
            entries.Where(entry => entry.Type == facetType)
                .SelectMany(entry => entry.FacetValues ?? [])
                .CountBy(value => value)
                .ToDictionary(count => CompendiumEntryDocument.ToFacet(count.Key), count => count.Value));
    }

    public async Task<IReadOnlyList<CompendiumEntryName>> ListNamesAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var entries = await _entries.Find(OpenIn(systemId, access))
            .Project(entry => new
            {
                entry.Id,
                entry.Name,
                entry.OriginalLanguage,
                entry.Sources,
                Variants = entry.Variants.Select(variant => new { variant.Source, variant.Kind, variant.Name }),
            })
            .ToListAsync(cancellationToken);

        return
        [
            .. entries.Select(entry => new CompendiumEntryName(
                CompendiumEntryId.From(entry.Id),
                LocalizedTexts.FromDocument(entry.Name)!,
                entry.OriginalLanguage,
                [.. entry.Sources.Select(source => source.ToSource())],
                [
                    .. entry.Variants.Select(variant =>
                        new VariantName(variant.Source, variant.Kind, LocalizedTexts.FromDocument(variant.Name))),
                ])),
        ];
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

    private static FilterDefinition<CompendiumEntryDocument> OpenIn(RuleSystemId systemId, SourceAccess access)
    {
        var filters = Builders<CompendiumEntryDocument>.Filter;
        var system = systemId.Value;
        var books = access.OpenSourcesOf(systemId).ToArray();
        return filters.Where(entry => entry.SystemId == system && entry.RemovedAt == null)
               & filters.Where(entry =>
                   entry.Sources.Any(source => source.Kind == SourceKind.Srd || books.Contains(source.Source))
                   || entry.Variants.Any(variant => variant.Kind == SourceKind.Srd || books.Contains(variant.Source)));
    }
}
