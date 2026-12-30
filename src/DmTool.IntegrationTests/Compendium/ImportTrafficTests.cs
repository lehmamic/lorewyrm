using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;
using DmTool.IntegrationTests.Persistence;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class ImportTrafficTests : IAsyncLifetime
{
    private const string Entries = "compendiumEntries";
    private const string SrdPack = "compendium/dnd-2024-srd/pack.json";
    private const int OwnEntries = 1500;

    private readonly CollectionTraffic _traffic = new(Entries);
    private readonly ApiFactory _factory;
    private HttpClient _administrator = null!;

    public ImportTrafficTests() => _factory = new ApiFactory { PackPath = string.Empty, Traffic = [_traffic] };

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
    public async Task AnImportReadsOnlyWhatItComparesAndTheEntriesThatChange()
    {
        // The spells of another book that contradict the first ones of the large pack
        await UploadAsync("small pack, first import", Archive(Pack("dusk-almanac", "1.0.0", SrdSpells().Take(5), own: 0)));
        await UploadAsync("large pack, first import", Archive(LargePack("1.0.0")));
        var stored = await StoredBytesAsync();

        var changedPack = Archive(Change(LargePack("1.0.0"), "1.0.1"));
        var (packPreview, _) = await UploadAsync("large pack, few changes, dry run", changedPack, "?dryRun=true");
        var (packBytes, packBody) = await UploadAsync("large pack, few changes", changedPack);
        var (samePlugin, _) = await UploadAsync("plugin, same version again", Plugin(raisedBy: 0));
        var (newPlugin, _) = await UploadAsync("plugin, new version without changes to the compendium", Plugin(raisedBy: 1));
        var (pluginPreview, _) = await UploadAsync("plugin, few changes, dry run", Plugin(raisedBy: 2, changesCompendium: true), "?dryRun=true");
        var (changedPlugin, pluginBody) = await UploadAsync("plugin, few changes", Plugin(raisedBy: 2, changesCompendium: true));

        AssertCounts(packBody);
        AssertCounts(pluginBody);
        Assert.Equal(5, packBody.GetProperty("details").GetProperty("contentPacks")[0].GetProperty("ruleConflicts").GetArrayLength());
        Assert.All(
            [packPreview, packBytes, samePlugin, newPlugin, pluginPreview, changedPlugin],
            read => Assert.True(
                read > 0 && read < stored / 5,
                $"A small import read {read:N0} of {stored:N0} bytes. Compare with a projection and load only changed entries completely."));
    }

    private static void AssertCounts(JsonElement body)
    {
        var pack = body.GetProperty("details").GetProperty("contentPacks")[0];
        Assert.Equal(
            (1, 2, 1),
            (pack.GetProperty("added").GetInt32(), pack.GetProperty("changed").GetInt32(), pack.GetProperty("removed").GetInt32()));
    }

    private async Task<(long Bytes, JsonElement Body)> UploadAsync(string name, byte[] archive, string query = "")
    {
        JsonElement body = default;
        var bytes = await _traffic.MeasureAsync(async () =>
        {
            (var status, body) = await _administrator.UploadPackageAsync(archive, query);
            Assert.True(status == HttpStatusCode.OK, body.ToString());
        });
        TestContext.Current.TestOutputHelper?.WriteLine($"{name}: {bytes:N0} bytes");
        return (bytes, body);
    }

    private async Task<long> StoredBytesAsync()
    {
        var sum = await _factory.Database.GetCollection<BsonDocument>(Entries).Aggregate()
            .Group(new BsonDocument { ["_id"] = BsonNull.Value, ["bytes"] = new BsonDocument("$sum", new BsonDocument("$bsonSize", "$$ROOT")) })
            .SingleAsync(Token);
        TestContext.Current.TestOutputHelper?.WriteLine($"stored entries: {sum["bytes"].ToInt64():N0} bytes");
        return sum["bytes"].ToInt64();
    }

    private static byte[] Archive(byte[] pack) =>
        ContentPackArchive.Of(("pack.json", pack));

    private static byte[] Plugin(int raisedBy, bool changesCompendium = false)
    {
        var files = Directory.GetFiles(ApiFactory.DndPluginDist, "*", SearchOption.AllDirectories)
            .Select(file => (Name: Path.GetRelativePath(ApiFactory.DndPluginDist, file).Replace('\\', '/'), Data: File.ReadAllBytes(file)))
            .ToDictionary(file => file.Name, file => file.Data, StringComparer.Ordinal);
        if (raisedBy > 0)
        {
            var manifest = JsonNode.Parse(files["manifest.json"])!;
            var version = Version.Parse((string)manifest["version"]!);
            manifest["version"] = new Version(version.Major, version.Minor, version.Build + raisedBy).ToString();
            files["manifest.json"] = JsonSerializer.SerializeToUtf8Bytes(manifest);
        }

        if (changesCompendium)
        {
            files[SrdPack] = Change(files[SrdPack], "99.0.0");
        }

        return ContentPackArchive.Of([.. files.Select(file => (file.Key, file.Value))]);
    }

    // Keeps the text of the other entries as it is, because one that is escaped in another way counts as changed.
    private static byte[] Change(byte[] pack, string version)
    {
        using var document = JsonDocument.Parse(pack);
        var manifest = JsonNode.Parse(document.RootElement.GetProperty("manifest").GetRawText())!;
        manifest["version"] = version;
        List<string> entries = [.. document.RootElement.GetProperty("entries").EnumerateArray().Select(entry => entry.GetRawText())];
        entries[^1] = With(entries[^1], "tags", new JsonArray("changed"));
        entries[^2] = With(entries[^2], "tags", new JsonArray("changed"));
        entries[^3] = With(entries[^3], "id", $"{JsonNode.Parse(entries[^3])!["id"]}-added");
        return Encoding.UTF8.GetBytes($$"""{"manifest":{{manifest.ToJsonString()}},"entries":[{{string.Join(',', entries)}}]}""");
    }

    private static string With(string entry, string property, JsonNode value)
    {
        var changed = JsonNode.Parse(entry)!;
        changed[property] = value;
        return changed.ToJsonString();
    }

    private static byte[] LargePack(string version) => Pack("lantern-atlas", version, SrdSpells(), OwnEntries);

    private static IEnumerable<string> SrdSpells() =>
        JsonNode.Parse(File.ReadAllText(Path.Combine(ApiFactory.DndPluginDist, SrdPack)))!["entries"]!.AsArray()
            .Where(entry => (string)entry!["type"]! == "spell")
            .Select(entry => (string)entry!["id"]!);

    private static byte[] Pack(string id, string version, IEnumerable<string> spells, int own) =>
        JsonSerializer.SerializeToUtf8Bytes(new
        {
            manifest = new
            {
                id,
                system = "dnd-2024",
                version,
                schemaVersion = 1,
                originalLanguage = "en",
                languages = new[] { "en", "de" },
                sources = new[] { new { id, kind = "book", name = new { en = id, de = id }, license = "proprietary" } },
            },
            entries = spells.Concat(Enumerable.Range(1, own).Select(number => $"dnd-2024:magic-item:lantern-{number}"))
                .Select(entry => new
                {
                    id = entry,
                    type = entry.Split(':')[1],
                    name = new { en = $"{entry} of {id}" },
                    description = new { en = string.Join(' ', Enumerable.Repeat("A lantern glows in the fog.", 120)) },
                    untranslated = new[] { "de" },
                    sources = new[] { new { source = id } },
                    data = new { level = id.Length },
                }),
        });
}
