using Microsoft.Extensions.Logging;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed partial class BookSectionLayerMigration : ICollectionMigration
{
    private const int WriteBatchSize = 50;

    private readonly ILogger<BookSectionLayerMigration> _logger;
    private readonly Func<BookSectionDocument, BookSectionDocument> _convert;

    public BookSectionLayerMigration(ILogger<BookSectionLayerMigration> logger)
        : this(logger, Convert)
    {
    }

    internal BookSectionLayerMigration(
        ILogger<BookSectionLayerMigration> logger, Func<BookSectionDocument, BookSectionDocument> convert)
    {
        _logger = logger;
        _convert = convert;
    }

    public static BookSectionDocument Convert(BookSectionDocument former) => former with { Layers = [.. former.ReadLayers()] };

    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var sections = database.GetCollection<BookSectionDocument>(BookSectionDocument.CollectionName);
        var stored = await sections.Find(section => section.Layers == null).As<BsonDocument>().ToListAsync(cancellationToken);

        foreach (var batch in ConvertAll(stored).Chunk(WriteBatchSize))
        {
            await sections.BulkWriteAsync(
                batch.Select(document => new UpdateOneModel<BookSectionDocument>(
                    Builders<BookSectionDocument>.Filter.Where(section =>
                        section.Id == document.Id
                        && section.Layers == null
                        && section.PackId == document.PackId
                        && section.ContentHash == document.ContentHash),
                    Builders<BookSectionDocument>.Update.Set(section => section.Layers, document.Layers))),
                new BulkWriteOptions { IsOrdered = false },
                cancellationToken);
        }
    }

    private List<BookSectionDocument> ConvertAll(List<BsonDocument> stored)
    {
        var converted = new List<BookSectionDocument>(stored.Count);
        var failed = new List<string>();

        foreach (var document in stored)
        {
            var id = document["_id"].ToString()!;
            try
            {
                var former = BsonSerializer.Deserialize<BookSectionDocument>(document);
                var reloaded = BsonSerializer.Deserialize<BookSectionDocument>(_convert(former).ToBson());
                if (BookSectionAnswer.OfFormer(former).ToComparable() == BookSectionAnswer.OfLayered(reloaded).ToComparable())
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
                $"{failed.Count} book sections would read differently with layers. Nothing was written, the log names them.");
        }

        return converted;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The book section {SectionId} could not be rewritten into a layer.")]
    private partial void LogUnreadable(Exception exception, string sectionId);

    [LoggerMessage(
        Level = LogLevel.Error,
        Message = "{Count} book sections would read differently with layers, so nothing was written: {SectionIds}")]
    private partial void LogDifferent(int count, string sectionIds);
}
