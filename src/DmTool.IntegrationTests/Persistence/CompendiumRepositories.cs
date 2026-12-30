using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.RulePlugins;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

internal static class CompendiumRepositories
{
    public static MongoCompendiumRepository Mongo(IMongoDatabase database) =>
        new(database, new CompendiumEntryCache(), new MongoRulePluginRepository(database, new RulePluginCache()));
}
