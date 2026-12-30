using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;
using DmTool.IntegrationTests.Persistence;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class SearchTrafficTests : IAsyncLifetime
{
    private const string Entries = "compendiumEntries";

    private readonly CollectionTraffic _traffic = new(Entries);
    private readonly ApiFactory _factory;
    private HttpClient _administrator = null!;

    public SearchTrafficTests() => _factory = new ApiFactory { PackPath = string.Empty, Traffic = [_traffic] };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await _factory.InitializeAsync();
        _administrator = _factory.CreateAdministratorClient();
    }

    public async ValueTask DisposeAsync()
    {
        _administrator.Dispose();
        await _factory.DisposeAsync();
    }

    [Fact]
    public async Task ASearchSortsByTheInstalledPluginWithoutReadingTheRuleData()
    {
        await InstallAsync(raisedBy: 1, "hp");
        var (hits, byHitPoints) = await SearchAsync(data => data.GetProperty("hp").GetDouble());
        await InstallAsync(raisedBy: 2, "abilities.str.score");
        var (_, byStrength) = await SearchAsync(
            data => data.GetProperty("abilities").GetProperty("str").GetProperty("score").GetDouble());

        var ruleData = await RuleDataBytesAsync();
        Assert.All(
            [byHitPoints, byStrength],
            read => Assert.True(
                read > 0 && read < ruleData,
                $"A search that sorts {hits} entries read {read:N0} bytes, their rule data alone has {ruleData:N0}. Sort by the stored sort values."));
    }

    private async Task<(int Hits, long Bytes)> SearchAsync(Func<JsonElement, double> valueOf)
    {
        var numbers = (await QueryAsync(first: 200)).GetProperty("nodes").EnumerateArray()
            .Select(node => valueOf(JsonDocument.Parse(node.GetProperty("data").GetString()!).RootElement))
            .ToArray();
        Assert.True(numbers.Distinct().Count() > 5);
        Assert.Equal(numbers.Order(), numbers);

        // Of the one entry of the page everything is read, so that the rest is what the sorting needs.
        var hits = 0;
        var bytes = await _traffic.MeasureAsync(async () => hits = (await QueryAsync(first: 1)).GetProperty("totalCount").GetInt32());
        TestContext.Current.TestOutputHelper?.WriteLine($"{hits} hits: {bytes:N0} bytes");
        return (hits, bytes);
    }

    private async Task<JsonElement> QueryAsync(int first) =>
        (await _administrator.GraphQLAsync(
            """
            query($first: Int!) {
              compendiumEntries(systemId: "dnd-2024", types: ["monster"], search: "a", first: $first) { totalCount nodes { data } }
            }
            """,
            new { first }))
        .GetProperty("data").GetProperty("compendiumEntries");

    private async Task<long> RuleDataBytesAsync()
    {
        var sum = await _factory.Database.GetCollection<BsonDocument>(Entries).Aggregate()
            .Match(new BsonDocument("type", "monster"))
            .Group(new BsonDocument { ["_id"] = BsonNull.Value, ["bytes"] = new BsonDocument("$sum", new BsonDocument("$strLenBytes", "$data")) })
            .SingleAsync(Token);
        return sum["bytes"].ToInt64();
    }

    private async Task InstallAsync(int raisedBy, string sort)
    {
        var files = Directory.GetFiles(ApiFactory.DndPluginDist, "*", SearchOption.AllDirectories)
            .ToDictionary(file => Path.GetRelativePath(ApiFactory.DndPluginDist, file).Replace('\\', '/'), File.ReadAllBytes);
        var manifest = JsonNode.Parse(files["manifest.json"])!;
        var version = Version.Parse((string)manifest["version"]!);
        manifest["version"] = new Version(version.Major, version.Minor, version.Build + raisedBy).ToString();
        files["manifest.json"] = JsonSerializer.SerializeToUtf8Bytes(manifest);
        var pack = JsonNode.Parse(files["pack.json"])!;
        pack["entryViews"]!["monster"]!["sort"] = new JsonArray(sort);
        files["pack.json"] = JsonSerializer.SerializeToUtf8Bytes(pack);

        var (status, body) = await _administrator.UploadPackageAsync(
            ContentPackArchive.Of([.. files.Select(file => (file.Key, file.Value))]));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }
}
