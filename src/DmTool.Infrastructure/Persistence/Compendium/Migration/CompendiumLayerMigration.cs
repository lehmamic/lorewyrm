using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using Microsoft.Extensions.Logging;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed partial class CompendiumLayerMigration : ICollectionMigration
{
    private const int WriteBatchSize = 500;

    private readonly ILogger<CompendiumLayerMigration> _logger;
    private readonly Func<CompendiumEntryDocument, Instant, CompendiumEntryDocument> _convert;

    public CompendiumLayerMigration(ILogger<CompendiumLayerMigration> logger)
        : this(logger, Convert)
    {
    }

    internal CompendiumLayerMigration(
        ILogger<CompendiumLayerMigration> logger, Func<CompendiumEntryDocument, Instant, CompendiumEntryDocument> convert)
    {
        _logger = logger;
        _convert = convert;
    }

    public static CompendiumEntryDocument Convert(CompendiumEntryDocument former, Instant firstImportedAt) =>
        CompendiumEntryDocument.From(former.ToEntryOfOneLayer(firstImportedAt), sortPaths: []);

    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var entries = database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        var packs = database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName);
        var stored = await entries.Find(entry => entry.Layers == null).As<BsonDocument>().ToListAsync(cancellationToken);
        var firstImports = await packs.Find(_ => true)
            .Project(pack => new { pack.Id, pack.ImportedAt, pack.FirstImportedAt })
            .ToListAsync(cancellationToken);
        var firstImportOf = firstImports.ToDictionary(
            pack => pack.Id, pack => pack.FirstImportedAt ?? pack.ImportedAt, StringComparer.Ordinal);

        await WriteAsync(entries, ConvertAll(stored, firstImportOf), cancellationToken);

        foreach (var pack in firstImports.Where(pack => pack.FirstImportedAt is null))
        {
            await packs.UpdateOneAsync(
                document => document.Id == pack.Id && document.FirstImportedAt == null,
                Builders<ContentPackDocument>.Update.Set(document => document.FirstImportedAt, pack.ImportedAt),
                cancellationToken: cancellationToken);
        }
    }

    private static async Task WriteAsync(
        IMongoCollection<CompendiumEntryDocument> entries,
        IEnumerable<CompendiumEntryDocument> converted,
        CancellationToken cancellationToken)
    {
        foreach (var batch in converted.Chunk(WriteBatchSize))
        {
            await entries.BulkWriteAsync(
                batch.Select(document => new UpdateOneModel<CompendiumEntryDocument>(
                    Builders<CompendiumEntryDocument>.Filter.Where(entry =>
                        entry.Id == document.Id
                        && entry.Layers == null
                        && entry.ContentHash == document.ContentHash
                        && entry.RemovedAt == document.RemovedAt),
                    Builders<CompendiumEntryDocument>.Update
                        .Set(entry => entry.Layers, document.Layers)
                        .Set(entry => entry.SearchViews, document.SearchViews))),
                new BulkWriteOptions { IsOrdered = false },
                cancellationToken);
        }
    }

    private static bool AnswersAlike(CompendiumEntryDocument former, CompendiumEntryDocument converted)
    {
        var entry = converted.ToEntry();
        var imageId = former.Image?.ImageId;

        return FormerEntryAnswers.StateOf(former).ToComparable() == LayeredEntryAnswers.StateOf(converted, entry).ToComparable()
            && AccessesTo(former).All(access =>
                FormerEntryAnswers.Of(former, access).ToComparable()
                == LayeredEntryAnswers.Of(converted, entry, access, imageId).ToComparable());
    }

    private static IEnumerable<SourceAccess> AccessesTo(CompendiumEntryDocument former)
    {
        var system = RuleSystemId.From(former.SystemId);
        BookId[] books =
        [
            .. former.Sources.Select(source => source.Source)
                .Concat(former.Variants.Select(variant => variant.Source))
                .Distinct(StringComparer.Ordinal)
                .Select(source => BookId.Of(system, source)),
        ];

        return
        [
            SourceAccess.OnlyOpen,
            .. from first in books from second in books select new SourceAccess(new HashSet<BookId> { first, second }),
            new SourceAccess(books.ToHashSet()),
        ];
    }

    private List<CompendiumEntryDocument> ConvertAll(
        List<BsonDocument> stored, Dictionary<string, Instant> firstImportOf)
    {
        var converted = new List<CompendiumEntryDocument>(stored.Count);
        var failed = new List<string>();

        foreach (var document in stored)
        {
            var id = document["_id"].ToString()!;
            try
            {
                var former = BsonSerializer.Deserialize<CompendiumEntryDocument>(document);
                var result = _convert(former, firstImportOf.GetValueOrDefault(former.PackId, NodaConstants.UnixEpoch));
                var reloaded = BsonSerializer.Deserialize<CompendiumEntryDocument>(result.ToBson());
                if (AnswersAlike(former, reloaded))
                {
                    converted.Add(reloaded);
                }
                else
                {
                    failed.Add(id);
                }
            }
            catch (Exception exception)
            {
                LogUnreadable(exception, id);
                failed.Add(id);
            }
        }

        if (failed.Count > 0)
        {
            LogDifferent(failed.Count, string.Join(", ", failed));
            throw new InvalidOperationException(
                $"{failed.Count} compendium entries would answer differently with layers. Nothing was written, the log names them.");
        }

        return converted;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The compendium entry {EntryId} could not be rewritten into a layer.")]
    private partial void LogUnreadable(Exception exception, string entryId);

    [LoggerMessage(
        Level = LogLevel.Error,
        Message = "{Count} compendium entries would answer differently with layers, so nothing was written: {EntryIds}")]
    private partial void LogDifferent(int count, string entryIds);
}
