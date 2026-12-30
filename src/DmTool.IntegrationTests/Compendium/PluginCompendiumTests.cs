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

    [Fact]
    public async Task ThePackOfAPluginCannotBeUploadedOnItsOwn()
    {
        await using var factory = new ApiFactory { PackPath = string.Empty, BundlePath = _bundles.FullName };
        await factory.InitializeAsync();
        using var administrator = factory.CreateAdministratorClient();
        await administrator.UploadPackageAsync(Archive(Fixture, Files()));
        var compendium = Path.Combine(Path.GetDirectoryName(Fixture)!, "compendium", PackId);

        var (status, body) = await administrator.UploadPackageAsync(
            Archive(compendium, Directory.GetFiles(compendium, "*", SearchOption.AllDirectories)), path: "/admin/content-packs");

        Assert.Equal(HttpStatusCode.UnprocessableEntity, status);
        Assert.Contains(
            $"the content pack {PackId} comes with the rule plugin mausritter",
            Assert.Single(body.GetProperty("problems").EnumerateArray()).GetString(),
            StringComparison.Ordinal);
        var packs = (await administrator.GraphQLAsync("{ contentPacks { packId isFromPlugin } }"))
            .GetProperty("data").GetProperty("contentPacks");
        Assert.True(Assert.Single(packs.EnumerateArray()).GetProperty("isFromPlugin").GetBoolean());
    }

    private static byte[] Archive(string folder, string[] files) =>
        ContentPackArchive.Of(
            [.. files.Select(file => (Path.GetRelativePath(folder, file).Replace('\\', '/'), File.ReadAllBytes(file)))]);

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
              readableBooks(systemId: "mausritter", locale: "de") {
                bookId name isLicensed license attribution chapters { chapterId sections { sectionId } }
              }
              bookSection(bookId: "mausritter:mausritter-srd", chapterId: "burrows", sectionId: "light") { text }
              searchBooks(systemId: "mausritter", search: "whiskerbell") { totalCount nodes { bookName sectionId } }
            }
            """,
            new { ids = new[] { OnlyInCompendium } })).GetProperty("data");

        Assert.Equal(4, data.GetProperty("compendiumEntries").GetProperty("totalCount").GetInt32());
        var types = data.GetProperty("compendiumFilters").GetProperty("types").EnumerateArray()
            .Select(type => (type.GetProperty("type").GetString(), type.GetProperty("count").GetInt32()));
        Assert.Equal([("creature", 1), ("item", 3)], types.OrderBy(type => type.Item1, StringComparer.Ordinal));
        var entry = Assert.Single(data.GetProperty("compendiumEntriesByIds").EnumerateArray());
        Assert.Equal("Eichelhelm", entry.GetProperty("name").GetString());

        AssertReadsTheBook(data);

        var found = await client.CallToolAsync("search_compendium", new { systemId = "mausritter", search = "acorn" });
        Assert.Contains(OnlyInCompendium, found.ToString(), StringComparison.Ordinal);

        var pack = await factory.Database.GetCollection<BsonDocument>("contentPacks")
            .Find(document => document["_id"] == PackId).SingleAsync(Token);
        Assert.Contains("Plugin", pack.ToString(), StringComparison.Ordinal);
    }

    private static void AssertReadsTheBook(JsonElement data)
    {
        var book = Assert.Single(data.GetProperty("readableBooks").EnumerateArray());
        Assert.Equal("Freie Regeln (Fixture)", book.GetProperty("name").GetString());
        Assert.False(book.GetProperty("isLicensed").GetBoolean());
        Assert.Equal("CC-BY-4.0", book.GetProperty("license").GetString());
        Assert.StartsWith("Invented rules", book.GetProperty("attribution").GetString(), StringComparison.Ordinal);
        Assert.Equal(
            ["light", "neighbours", "resting"],
            book.GetProperty("chapters").EnumerateArray()
                .SelectMany(chapter => chapter.GetProperty("sections").EnumerateArray())
                .Select(section => section.GetProperty("sectionId").GetString()));
        Assert.Contains("Every tunnel is dark", data.GetProperty("bookSection").GetProperty("text").GetString(), StringComparison.Ordinal);
        var hit = Assert.Single(data.GetProperty("searchBooks").GetProperty("nodes").EnumerateArray());
        Assert.Equal(
            ("Free rules (fixture)", "resting"), (hit.GetProperty("bookName").GetString(), hit.GetProperty("sectionId").GetString()));
    }
}
