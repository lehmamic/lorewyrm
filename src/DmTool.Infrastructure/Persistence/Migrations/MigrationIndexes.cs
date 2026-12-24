using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed class MigrationIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var runs = database.GetCollection<MigrationRunDocument>(MigrationRunDocument.CollectionName);
        var runKeys = Builders<MigrationRunDocument>.IndexKeys;
        await runs.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<MigrationRunDocument>(
                    runKeys.Ascending(run => run.Key), new CreateIndexOptions { Name = "key", Unique = true }),
                new CreateIndexModel<MigrationRunDocument>(
                    runKeys.Ascending(run => run.Status).Ascending(run => run.CreatedAt),
                    new CreateIndexOptions { Name = "status_created" }),
                new CreateIndexModel<MigrationRunDocument>(
                    runKeys.Descending(run => run.CreatedAt), new CreateIndexOptions { Name = "created" }),
            ],
            cancellationToken);

        var replacementRuns = database.GetCollection<ReplacementRunDocument>(ReplacementRunDocument.CollectionName);
        var replacementKeys = Builders<ReplacementRunDocument>.IndexKeys;
        await replacementRuns.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<ReplacementRunDocument>(
                    replacementKeys.Ascending(run => run.Key), new CreateIndexOptions { Name = "key", Unique = true }),
                new CreateIndexModel<ReplacementRunDocument>(
                    replacementKeys.Ascending(run => run.Status).Ascending(run => run.CreatedAt),
                    new CreateIndexOptions { Name = "status_created" }),
                new CreateIndexModel<ReplacementRunDocument>(
                    replacementKeys.Ascending(run => run.SystemId), new CreateIndexOptions { Name = "system" }),
            ],
            cancellationToken);

        var items = database.GetCollection<MigrationItemDocument>(MigrationItemDocument.CollectionName);
        var itemKeys = Builders<MigrationItemDocument>.IndexKeys;
        await items.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<MigrationItemDocument>(
                    itemKeys.Ascending(item => item.RunId), new CreateIndexOptions { Name = "run" }),
                new CreateIndexModel<MigrationItemDocument>(
                    itemKeys.Ascending(item => item.ExpiresAt),
                    new CreateIndexOptions { Name = "expires_ttl", ExpireAfter = TimeSpan.Zero }),
            ],
            cancellationToken);
    }
}
