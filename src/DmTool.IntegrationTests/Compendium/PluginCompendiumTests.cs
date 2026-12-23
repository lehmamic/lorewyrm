using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class PluginCompendiumTests : IDisposable
{
    private const string OnlyInCompendium = "mausritter:item:acorn-helmet";
    private const string PackId = "mausritter-srd";

    private static readonly string Fixture =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "mausritter", "dist");

    private readonly DirectoryInfo _bundles = Directory.CreateTempSubdirectory("rule-plugins-");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public void Dispose() => _bundles.Delete(recursive: true);

    [Fact]
    public async Task AfterTheStartEveryoneLooksUpTheFreeRulesOfABundledPlugin()
    {
        var target = Path.Combine(_bundles.FullName, "mausritter");
        foreach (var file in Files())
        {
            var copy = Path.Combine(target, Path.GetRelativePath(Fixture, file));
            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(file, copy);
        }

        await using var factory = new ApiFactory { PackPath = string.Empty, BundlePath = _bundles.FullName };
        await factory.InitializeAsync();

        await AssertEveryoneReadsTheFreeRules(factory);
    }

    [Fact]
    public async Task AfterTheUploadEveryoneLooksUpTheFreeRulesOfThePlugin()
    {
        await using var factory = new ApiFactory { PackPath = string.Empty, BundlePath = _bundles.FullName };
        await factory.InitializeAsync();
        using var administrator = factory.CreateAdministratorClient();

        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of(
            [.. Files().Select(file => (Path.GetRelativePath(Fixture, file).Replace('\\', '/'), File.ReadAllBytes(file)))]));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        await AssertEveryoneReadsTheFreeRules(factory);
    }

    private static string[] Files() => Directory.GetFiles(Fixture, "*", SearchOption.AllDirectories);

    private static async Task AssertEveryoneReadsTheFreeRules(ApiFactory factory)
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var data = (await client.GraphQLAsync(
            """
            query($ids: [String!]!) {
              compendiumEntries(systemId: "mausritter", locale: "en", first: 10) { totalCount edges { node { id } } }
              compendiumFilters(systemId: "mausritter", locale: "en") { types { type count } }
              compendiumEntriesByIds(ids: $ids, locale: "de") { id name description }
            }
            """,
            new { ids = new[] { OnlyInCompendium } })).GetProperty("data");

        Assert.Equal(3, data.GetProperty("compendiumEntries").GetProperty("totalCount").GetInt32());
        var type = Assert.Single(data.GetProperty("compendiumFilters").GetProperty("types").EnumerateArray());
        Assert.Equal(("item", 3), (type.GetProperty("type").GetString(), type.GetProperty("count").GetInt32()));
        var entry = Assert.Single(data.GetProperty("compendiumEntriesByIds").EnumerateArray());
        Assert.Equal("Eichelhelm", entry.GetProperty("name").GetString());

        var found = await client.CallToolAsync("search_compendium", new { systemId = "mausritter", search = "acorn" });
        Assert.Contains(OnlyInCompendium, found.ToString(), StringComparison.Ordinal);

        var pack = await factory.Database.GetCollection<BsonDocument>("contentPacks")
            .Find(document => document["_id"] == PackId).SingleAsync(Token);
        Assert.Contains("Plugin", pack.ToString(), StringComparison.Ordinal);
    }
}
