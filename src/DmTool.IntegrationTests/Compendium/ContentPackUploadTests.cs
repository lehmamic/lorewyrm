using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Persistence;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class ContentPackUploadTests(SamplePacksFixture fixture) : IClassFixture<SamplePacksFixture>
{
    private ApiFactory Api => fixture.Api;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task RequiresASignedInUser()
    {
        using var client = Api.CreateClient();

        var (status, _) = await Upload(client, ContentPackArchive.Of(Sample(SampleContentPack.Dnd)));

        Assert.Equal(HttpStatusCode.Unauthorized, status);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("offline_access")]
    public async Task RefusesUsersWithoutAnUploadRole(string? role)
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        if (role is not null)
        {
            client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, role);
        }

        var (status, _) = await Upload(client, [1, 2, 3]);

        Assert.Equal(HttpStatusCode.Forbidden, status);
    }

    [Fact]
    public async Task AcceptsAPackagePublisher()
    {
        using var client = PackagePublisher();

        var (status, body) = await Upload(client, ContentPackArchive.Of(Sample(SampleContentPack.Dnd)));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("unchanged", body.GetProperty("status").GetString());
    }

    [Fact]
    public async Task APackagePublisherHasNoOtherAdministratorRights()
    {
        using var client = PackagePublisher();

        var result = await client.GraphQLAsync("{ books { id } }", allowErrors: true);

        Assert.Equal("FORBIDDEN", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    [Theory]
    [InlineData(SampleContentPack.Dnd)]
    [InlineData(SampleContentPack.Mausritter)]
    public async Task ReportsAPackImportedAtStartAsUnchanged(string name)
    {
        using var client = Api.CreateAdministratorClient();

        var (status, body) = await Upload(client, ContentPackArchive.Of(Sample(name)));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal((name, "unchanged"), (body.GetProperty("packId").GetString(), body.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task ImportsAChangedPackAndTheOriginalAgain()
    {
        using var client = Api.CreateAdministratorClient();
        var pack = JsonNode.Parse(Sample(SampleContentPack.Mausritter).Pack)!;
        pack["manifest"]!["version"] = "9.0.0";
        pack["entries"]![0]!["name"]!["en"] = "Uploaded Spear";

        var (status, body) = await Upload(client, ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), NoImages)));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(("updated", 1), (body.GetProperty("status").GetString(), body.GetProperty("changed").GetInt32()));
        Assert.Contains(await Entries(Api), entry => entry.Name["en"] == "Uploaded Spear");

        (_, body) = await Upload(client, ContentPackArchive.Of(Sample(SampleContentPack.Mausritter)));

        Assert.Equal("updated", body.GetProperty("status").GetString());
        Assert.DoesNotContain(await Entries(Api), entry => entry.Name["en"] == "Uploaded Spear");
    }

    [Fact]
    public async Task RejectsAnInvalidPackWithAllProblemsAndWritesNothing()
    {
        using var client = Api.CreateAdministratorClient();
        var pack = JsonNode.Parse(Sample(SampleContentPack.Dnd).Pack)!;
        pack["manifest"]!["version"] = "9.0.0";
        pack["entries"]![0]!["name"]!["en"] = "Must not arrive";
        pack["entries"]![1]!["sources"]![0]!["source"] = "unknown-book";
        var before = await Entries(Api);

        var (status, body) = await Upload(client, ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), NoImages)));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, status);
        Assert.Equal(4, body.GetProperty("problems").GetArrayLength());
        Assert.Equal(
            before.Select(entry => (entry.Id, entry.ContentHash)),
            (await Entries(Api)).Select(entry => (entry.Id, entry.ContentHash)));
    }

    [Fact]
    public async Task RefusesOtherContentUnderTheSameVersion()
    {
        using var client = Api.CreateAdministratorClient();
        var pack = JsonNode.Parse(Sample(SampleContentPack.Dnd).Pack)!;
        pack["entries"]![0]!["name"]!["en"] = "Must not arrive";

        var (status, body) = await Upload(
            client, ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), Sample(SampleContentPack.Dnd).Images)));

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal(1, body.GetProperty("problems").GetArrayLength());
        Assert.DoesNotContain(await Entries(Api), entry => entry.Name["en"] == "Must not arrive");
    }

    [Fact]
    public async Task RejectsWhatIsNoArchive()
    {
        using var client = Api.CreateAdministratorClient();

        var (status, body) = await Upload(client, [1, 2, 3]);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, status);
        Assert.Equal(1, body.GetProperty("problems").GetArrayLength());
    }

    [Fact]
    public async Task ShowsOnlyOpenTextOfAnUploadedPackWhenNoBookIsUnlocked()
    {
        await using var own = new ApiFactory { PackPath = string.Empty, BundlesBringTheirCompendium = false };
        await own.InitializeAsync();
        using var client = own.CreateAdministratorClient();
        using var reader = own.CreateClientFor(Guid.NewGuid().ToString("N"));

        var (_, body) = await Upload(client, ContentPackArchive.Of(Sample(SampleContentPack.Dnd)));
        var result = await reader.GraphQLAsync(
            """
            {
              compendiumEntriesByIds(ids: ["dnd-2024:monster:cave-toad", "dnd-2024:spell:frost-veil"], locale: "en") {
                name description restricted imageUrl
              }
            }
            """);

        Assert.Equal("imported", body.GetProperty("status").GetString());
        var entries = result.GetProperty("data").GetProperty("compendiumEntriesByIds");
        Assert.Equal("Cave Toad", entries[0].GetProperty("name").GetString());
        Assert.True(entries[0].GetProperty("restricted").GetBoolean());
        Assert.Equal(JsonValueKind.Null, entries[0].GetProperty("description").ValueKind);
        Assert.Equal(JsonValueKind.Null, entries[0].GetProperty("imageUrl").ValueKind);
        Assert.False(entries[1].GetProperty("restricted").GetBoolean());
        Assert.Contains("Open wording", entries[1].GetProperty("description").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ANewPackKeepsWhatAnotherServerWroteWithoutAnnouncingIt()
    {
        await using var own = new ApiFactory { PackPath = string.Empty, BundlesBringTheirCompendium = false };
        await own.InitializeAsync();
        using var client = own.CreateAdministratorClient();
        var pack = JsonNode.Parse(Sample(SampleContentPack.Mausritter).Pack)!;
        await Upload(client, ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), NoImages)));
        var id = CompendiumEntryId.From(pack["entries"]![0]!["id"]!.GetValue<string>());
        await using var scope = own.Services.CreateAsyncScope();
        var known = Assert.Single(await scope.ServiceProvider.GetRequiredService<ICompendiumRepository>().FindByIdsAsync([id], Token));
        var otherLayer = known.MainLayer with { PackId = ContentPackId.From("of-another-server") };
        await CompendiumRepositories.Mongo(own.Database).SaveAsync([known.WithLayer(otherLayer)], Token);

        pack["manifest"]!["id"] = "a-second-pack";
        var (status, body) = await Upload(client, ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), NoImages)));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        var stored = Assert.Single(await Entries(own), entry => entry.Id == id.Value);
        Assert.Equal(
            ["a-second-pack", SampleContentPack.Mausritter, otherLayer.PackId.Value],
            stored.Layers!.Select(layer => layer.PackId).Order(StringComparer.Ordinal));
    }

    [Theory]
    [InlineData("/admin/content-packs")]
    [InlineData("/admin/packages")]
    public async Task ASecondPackAddsLayersAndTheBookStaysThatOfTheFirst(string address)
    {
        await using var own = new ApiFactory { PackPath = string.Empty, BundlesBringTheirCompendium = false };
        await own.InitializeAsync();
        using var client = own.CreateAdministratorClient();
        await Upload(client, ContentPackArchive.Of(Sample(SampleContentPack.Dnd)));
        var pack = JsonNode.Parse(Sample(SampleContentPack.Dnd).Pack)!;
        pack["manifest"]!["id"] = "a-second-pack";
        pack["entries"]![1]!["id"] = "dnd-2024:spell:only-second";
        pack["books"]![1]!["chapters"]![0]!["sections"]![0]!["title"]!["en"] = "Second casting";
        var archive = ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), Sample(SampleContentPack.Dnd).Images));

        var (dryStatus, dry) = await Upload(client, archive, $"{address}?dryRun=true");
        Assert.Equal(HttpStatusCode.OK, dryStatus);
        Assert.All(await Entries(own), entry => Assert.Single(entry.Layers!));
        var (status, body) = await Upload(client, archive, address);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(ExtendedIds(dry), ExtendedIds(body));
        Assert.Equal(4, ExtendedIds(body).Length);
        Assert.DoesNotContain("dnd-2024:spell:only-second", ExtendedIds(body));
        Assert.Equal(6, (await Entries(own)).Count);

        var result = await client.GraphQLAsync(
            """
            {
              readableBooks(systemId: "dnd-2024", locale: "en") { bookId chapters { sections { title } } }
            }
            """);
        var books = result.GetProperty("data").GetProperty("readableBooks").EnumerateArray().ToArray();
        Assert.Equal(2, books.Length);
        Assert.DoesNotContain("Second casting", result.ToString(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(40, HttpStatusCode.UnprocessableEntity)]
    [InlineData(91, HttpStatusCode.RequestEntityTooLarge)]
    public async Task KestrelReadsArchivesUpToTheLimit(int megabytes, HttpStatusCode expected)
    {
        await using var own = new ApiFactory { BundlesBringTheirCompendium = false };
        await own.InitializeAsync();
        own.UseKestrel(0);
        using var client = own.CreateAdministratorClient();
        client.DefaultRequestHeaders.ExpectContinue = true;

        var (status, _) = await Upload(client, new byte[megabytes * 1024 * 1024]);

        Assert.Equal(expected, status);
    }

    private static Dictionary<string, byte[]> NoImages => [];

    private HttpClient PackagePublisher()
    {
        var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, "package-publisher");
        return client;
    }

    private static SampleContentPack Sample(string name) => SampleContentPack.Load(name);

    private static async Task<(HttpStatusCode Status, JsonElement Body)> Upload(
        HttpClient client, byte[] archive, string address = "/admin/content-packs")
    {
        using var content = new ByteArrayContent(archive);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var response = await client.PostAsync(address, content, Token);
        var text = await response.Content.ReadAsStringAsync(Token);

        return (response.StatusCode, text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone());
    }

    private static string[] ExtendedIds(JsonElement body)
    {
        var pack = body.TryGetProperty("details", out var details) ? details.GetProperty("contentPacks")[0] : body;
        return [.. pack.GetProperty("extendedIds").EnumerateArray().Select(id => id.GetString()!)];
    }

    private static async Task<List<CompendiumEntryDocument>> Entries(ApiFactory api) =>
        await api.Database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName)
            .Find(_ => true).SortBy(entry => entry.Id).ToListAsync(Token);
}
