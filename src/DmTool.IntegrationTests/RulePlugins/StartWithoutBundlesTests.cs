using System.Net;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class StartWithoutBundlesTests
{
    private static readonly string NoBundles = Path.Combine(Path.GetTempPath(), $"no-rule-plugins-{Guid.NewGuid():N}");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheServerIsHealthyWithoutAnyRulePlugin()
    {
        await using var factory = new ApiFactory { PackPath = string.Empty, BundlePath = NoBundles };
        await factory.InitializeAsync();
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        using var health = await client.GetAsync("/health", Token);
        var plugins = await client.GraphQLAsync("{ rulePlugins { id } }");

        Assert.Equal(HttpStatusCode.OK, health.StatusCode);
        Assert.Empty(plugins.GetProperty("data").GetProperty("rulePlugins").EnumerateArray());
    }

    [Fact]
    public async Task AStartKeepsWhatIsInstalledAndWarmsUpThePlugin()
    {
        await using var installing = new ApiFactory { PackPath = string.Empty, BundlePath = NoBundles };
        await installing.InitializeAsync();
        using var administrator = installing.CreateAdministratorClient();
        var fixture = Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "mausritter", "dist");
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of(
        [
            .. Directory.GetFiles(fixture, "*", SearchOption.AllDirectories)
                .Select(file => (Path.GetRelativePath(fixture, file).Replace('\\', '/'), File.ReadAllBytes(file))),
        ]));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
        var before = await InstalledAsync(installing);

        await using var restarted = new ApiFactory
        {
            DatabaseName = installing.DatabaseName,
            PackPath = string.Empty,
            BundlePath = NoBundles,
        };
        await restarted.InitializeAsync();

        await using var scope = restarted.Services.CreateAsyncScope();
        var plugin = Assert.Single(await scope.ServiceProvider.GetRequiredService<IRulePluginRepository>().ListAsync(Token));
        var engine = (JintRuleEngine)restarted.Services.GetRequiredService<IRuleEngine>();
        Assert.True(engine.IsPrepared(new RulePluginScript(
            plugin.Manifest.SystemId.Value, plugin.Manifest.Version.Value, plugin.Manifest.Api.Value, plugin.Script)));
        Assert.NotEmpty(before["compendiumEntries"]);
        Assert.Equal(before, await InstalledAsync(restarted));
    }

    private static async Task<Dictionary<string, string[]>> InstalledAsync(ApiFactory factory)
    {
        var installed = new Dictionary<string, string[]>(StringComparer.Ordinal);
        foreach (var name in (string[])["rulePlugins", "contentPacks", "compendiumEntries", "bookSections"])
        {
            var documents = await factory.Database.GetCollection<BsonDocument>(name)
                .Find(FilterDefinition<BsonDocument>.Empty)
                .Sort(Builders<BsonDocument>.Sort.Ascending("_id"))
                .ToListAsync(Token);
            installed[name] = [.. documents.Select(document => document.ToJson())];
        }

        return installed;
    }
}
