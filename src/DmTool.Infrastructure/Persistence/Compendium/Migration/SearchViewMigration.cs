using DmTool.Domain.Compendium;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed class SearchViewMigration : ICollectionMigration
{
    private const int WriteBatchSize = 200;

    private const string SearchViews = "searchViews";

    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var entries = database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        using var completable = await entries
            .Find(entry =>
                entry.Layers!.Any(layer => layer.Origin == PackOrigin.Plugin)
                && entry.Layers!.Any(layer => layer.Origin == PackOrigin.ContentPack))
            .As<BsonDocument>()
            .ToCursorAsync(cancellationToken);

        while (await completable.MoveNextAsync(cancellationToken))
        {
            foreach (var batch in completable.Current.Select(Refresh).OfType<UpdateOneModel<CompendiumEntryDocument>>().Chunk(WriteBatchSize))
            {
                await entries.BulkWriteAsync(batch, new BulkWriteOptions { IsOrdered = false }, cancellationToken);
            }
        }
    }

    private static UpdateOneModel<CompendiumEntryDocument>? Refresh(BsonDocument stored)
    {
        var entry = BsonSerializer.Deserialize<CompendiumEntryDocument>(stored).ToEntry();
        var views = CompendiumEntryDocument.From(entry).ToBsonDocument()[SearchViews];
        var former = stored.GetValue(SearchViews, BsonNull.Value);

        // An import that ran in between already wrote complete views.
        return views == former
            ? null
            : new UpdateOneModel<CompendiumEntryDocument>(
                new BsonDocument { ["_id"] = stored["_id"], [SearchViews] = former },
                new BsonDocument("$set", new BsonDocument(SearchViews, views)));
    }
}
