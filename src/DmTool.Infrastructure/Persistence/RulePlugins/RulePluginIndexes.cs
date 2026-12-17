using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed class RulePluginIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var plugins = database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName);
        var keys = Builders<RulePluginDocument>.IndexKeys;

        await plugins.Indexes.CreateOneAsync(
            new CreateIndexModel<RulePluginDocument>(
                keys.Ascending(plugin => plugin.SystemId).Ascending(plugin => plugin.Version),
                new CreateIndexOptions { Name = "system_version_unique", Unique = true }),
            cancellationToken: cancellationToken);
    }
}
