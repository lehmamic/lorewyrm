using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class CompendiumEntryIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var entries = database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        var keys = Builders<CompendiumEntryDocument>.IndexKeys;

        await entries.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending(entry => entry.SystemId).Ascending(entry => entry.Type).Ascending(entry => entry.Id),
                    new CreateIndexOptions { Name = "system_type" }),
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending(entry => entry.SystemId).Ascending(entry => entry.Type).Ascending("searchViews.facetValues"),
                    new CreateIndexOptions { Name = "facet_values" }),
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending(entry => entry.PackId),
                    new CreateIndexOptions { Name = "pack" }),
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending(entry => entry.ImageId),
                    new CreateIndexOptions<CompendiumEntryDocument>
                    {
                        Name = "image",
                        PartialFilterExpression = Builders<CompendiumEntryDocument>.Filter.Exists(entry => entry.ImageId),
                    }),
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending("layers.packId"), new CreateIndexOptions { Name = "layer_pack" }),
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending("layers.image.imageId"), new CreateIndexOptions { Name = "layer_image" }),
                new CreateIndexModel<CompendiumEntryDocument>(
                    keys.Ascending(entry => entry.SystemId),
                    new CreateIndexOptions<CompendiumEntryDocument>
                    {
                        Name = "replacements",
                        PartialFilterExpression = Builders<CompendiumEntryDocument>.Filter.Exists("layers.replaces"),
                    }),
            ],
            cancellationToken);
    }
}
