using DmTool.Infrastructure.Persistence.RulePlugins;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed class EntrySortValueMigration(RulePluginCache cache) : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var plugins = new MongoRulePluginRepository(database, cache);
        var refresh = new EntrySortValueRefresh(database, plugins);
        foreach (var systemId in (await plugins.ListInstalledAsync(cancellationToken)).Select(plugin => plugin.SystemId).Distinct())
        {
            await refresh.RunAsync(systemId, cancellationToken);
        }
    }
}
