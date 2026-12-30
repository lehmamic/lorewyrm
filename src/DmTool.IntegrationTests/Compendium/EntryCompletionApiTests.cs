using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;
using DmTool.IntegrationTests.RulePlugins;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class EntryCompletionApiTests : IDisposable
{
    private const string Ledger = "glass-orchard:frost-ledger";
    private const string FrostGuard = "glass-orchard:spell:frost-guard";
    private const string MossCradle = "glass-orchard:spell:moss-cradle";
    private const string Windfall = "glass-orchard:spell:windfall";

    private const string Query =
        """
        query($ids: [String!]!, $locale: String!, $campaignId: ID) {
          compendiumEntriesByIds(ids: $ids, locale: $locale, campaignId: $campaignId) {
            id name description summary data textSource imageUrl imageAlt
            completion { source parts credit { name license attribution } }
          }
          autumn: compendiumEntries(systemId: "glass-orchard", campaignId: $campaignId, types: ["spell"], facets: [{ key: "season", values: ["autumn"] }], search: "frost") {
            totalCount
          }
          found: compendiumEntries(systemId: "glass-orchard", campaignId: $campaignId, search: "frostwache") { totalCount }
        }
        """;

    private static readonly string Fixture =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "glass-orchard", "dist");

    private static readonly string LedgerPack =
        Path.Combine(Repository.Root, "tooling", "verify", "fixtures", "content-packs", "glass-orchard-frost-ledger");

    private readonly DirectoryInfo _bundles = Directory.CreateTempSubdirectory("rule-plugins-");

    public void Dispose() => _bundles.Delete(recursive: true);

    [Fact]
    public async Task AReaderOfTheBookGetsWhatItLacksFromTheSrdWithItsCredit()
    {
        await using var factory = await StartWithTheLedgerAsync();
        using var reader = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await reader.CreateCampaignAsync("glass-orchard");
        await factory.AssignBookAsync(reader, Ledger);
        await reader.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, Ledger);

        var data = await ReadAsync(reader, "de", campaignId);

        var guard = EntryOf(data, FrostGuard);
        Assert.Equal(
            ("Frostwache", "frost-ledger", "Ein Mond über Hügeln"),
            (Text(guard, "name"), Text(guard, "textSource"), Text(guard, "imageAlt")));
        Assert.StartsWith("Ein Ring aus Reif", Text(guard, "description"), StringComparison.Ordinal);
        Assert.Equal("""{"ring":2,"crafts":["grafter"],"season":"autumn"}""", Text(guard, "data"));
        Assert.Equal(
            ["data.crafts", "data.season", "description.de", "image", "name.de", "summary.de", "summary.en"], PartsOf(guard));
        var credit = guard.GetProperty("completion").GetProperty("credit");
        Assert.Equal(("Freie Regeln (Fixture)", "CC-BY-4.0"), (Text(credit, "name"), Text(credit, "license")));
        Assert.StartsWith("Invented rules", Text(credit, "attribution"), StringComparison.Ordinal);

        var cradle = EntryOf(data, MossCradle);
        Assert.Equal("Moos", Text(cradle, "imageAlt"));
        Assert.Equal(JsonValueKind.Null, cradle.GetProperty("completion").ValueKind);

        var windfall = EntryOf(data, Windfall);
        Assert.Equal(("Windfall", """{"ring":1,"crafts":["grafter"]}"""), (Text(windfall, "name"), Text(windfall, "data")));
        Assert.Equal(["data.crafts"], PartsOf(windfall));

        using var picture = await reader.GetAsync(Text(guard, "imageUrl"), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, picture.StatusCode);

        Assert.Equal((1, 1), (Total(data, "autumn"), Total(data, "found")));
        Assert.StartsWith(
            "The ledger", Text(EntryOf(await ReadAsync(reader, "en", campaignId), FrostGuard), "description"), StringComparison.Ordinal);

        var tool = await reader.CallToolAsync("get_compendium_entries", new { ids = new[] { FrostGuard }, locale = "de", campaignId = BookClient.ToGuid(campaignId) });
        Assert.Contains("description.de", tool.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task WithoutTheBookNothingOfItShowsAndNothingChanges()
    {
        await using var factory = await StartWithTheLedgerAsync();
        using var reader = factory.CreateClientFor(Guid.NewGuid().ToString());

        var data = await ReadAsync(reader, "en");

        var guard = EntryOf(data, FrostGuard);
        Assert.StartsWith("A ring of rime", Text(guard, "description"), StringComparison.Ordinal);
        Assert.Contains("3", Text(guard, "data"), StringComparison.Ordinal);
        Assert.Equal("glass-orchard-srd", Text(guard, "textSource"));
        Assert.Equal("A moon over hills", Text(EntryOf(data, MossCradle), "imageAlt"));
        Assert.All(
            data.GetProperty("compendiumEntriesByIds").EnumerateArray(),
            entry => Assert.Equal(JsonValueKind.Null, entry.GetProperty("completion").ValueKind));
    }

    [Fact]
    public async Task ADryRunOfThePackAndOfThePluginAnswerWithTheSameOverview()
    {
        await using var factory = await StartWithTheLedgerAsync();
        using var administrator = factory.CreateAdministratorClient();

        var (_, pack) = await administrator.UploadPackageAsync(ArchiveOf(LedgerPack), "?dryRun=true");
        var (_, plugin) = await administrator.UploadPackageAsync(ArchiveOf(Fixture), "?dryRun=true");

        var overview = pack.GetProperty("details").GetProperty("contentPacks")[0].GetProperty("overview");
        var season = overview.GetProperty("fields").EnumerateArray().Single(field => Text(field, "field") == "data.season");
        Assert.Equal(
            (MossCradle, Windfall, FrostGuard),
            (season.GetProperty("overridden")[0].GetString(), season.GetProperty("omitted")[0].GetString(), season.GetProperty("fromPlugin")[0].GetString()));
        Assert.True(JsonElement.DeepEquals(
            overview, Assert.Single(plugin.GetProperty("details").GetProperty("installedPacks").EnumerateArray())));
    }

    private static byte[] ArchiveOf(string folder) => ContentPackArchive.Of(
        [.. Directory.GetFiles(folder, "*", SearchOption.AllDirectories)
            .Select(file => (Path.GetRelativePath(folder, file).Replace('\\', '/'), File.ReadAllBytes(file)))]);

    private static async Task<JsonElement> ReadAsync(HttpClient reader, string locale, string? campaignId = null)
    {
        var response = await reader.GraphQLAsync(Query, new { ids = new[] { FrostGuard, MossCradle, Windfall }, locale, campaignId });
        Assert.False(response.TryGetProperty("errors", out var errors), errors.ToString());
        return response.GetProperty("data");
    }

    private static JsonElement EntryOf(JsonElement data, string id) =>
        data.GetProperty("compendiumEntriesByIds").EnumerateArray().Single(entry => Text(entry, "id") == id);

    private static string? Text(JsonElement element, string property) => element.GetProperty(property).GetString();

    private static int Total(JsonElement data, string alias) => data.GetProperty(alias).GetProperty("totalCount").GetInt32();

    private static IEnumerable<string?> PartsOf(JsonElement entry) =>
        entry.GetProperty("completion").GetProperty("parts").EnumerateArray()
            .Select(part => part.GetString())
            .Order(StringComparer.Ordinal);

    private async Task<ApiFactory> StartWithTheLedgerAsync()
    {
        var target = Path.Combine(_bundles.FullName, "glass-orchard");
        foreach (var file in Directory.GetFiles(Fixture, "*", SearchOption.AllDirectories))
        {
            var copy = Path.Combine(target, Path.GetRelativePath(Fixture, file));
            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(file, copy);
        }

        var factory = new ApiFactory { PackPath = string.Empty, BundlePath = _bundles.FullName };
        await factory.InitializeAsync();
        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ArchiveOf(LedgerPack));
        Assert.True(status == HttpStatusCode.OK, body.ToString());

        return factory;
    }
}
