using System.Net.Http.Headers;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class LicensedBooksFixture : IAsyncLifetime
{
    public const string FirstBook = "dnd-2024:sample-book";
    public const string SecondBook = "dnd-2024:second-book";

    public const string InFirst = "dnd-2024:monster:cave-toad";
    public const string InSecond = "dnd-2024:feat:keen-caster";
    public const string InBoth = "dnd-2024:monster:twin-toad";
    public const string SrdRule = "dnd-2024:rule:sample-rule";
    public const string SrdVariant = "dnd-2024:spell:frost-veil";
    public const string SrdAndFirst = "dnd-2024:spell:ember-dart";

    public ApiFactory Api { get; init; } = new() { PackPath = string.Empty, BundlesBringTheirCompendium = false };

    public async ValueTask InitializeAsync()
    {
        await Api.InitializeAsync();
        using var administrator = Api.CreateAdministratorClient();
        using var content = new ByteArrayContent(ContentPackArchive.Of(PackWithTwoBooks()));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var response = await administrator.PostAsync("/admin/content-packs", content, TestContext.Current.CancellationToken);

        Assert.True(
            response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    public ValueTask DisposeAsync() => Api.DisposeAsync();

    private static SampleContentPack PackWithTwoBooks()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        var sources = pack["manifest"]!["sources"]!.AsArray();
        var second = sources.Single(source => (string?)source!["id"] == "sample-book")!.DeepClone();
        second["id"] = "second-book";
        second["name"] = new JsonObject { ["en"] = "Second Handbook", ["de"] = "Zweites Handbuch" };
        sources.Add(second);

        var entries = pack["entries"]!.AsArray();
        JsonNode Entry(string id) => entries.Single(entry => (string?)entry!["id"] == id)!;
        Entry(InSecond)["sources"]![0]!["source"] = "second-book";

        var twin = Entry(InFirst).DeepClone();
        twin["id"] = InBoth;
        twin["name"] = new JsonObject { ["en"] = "Twin Toad", ["de"] = "Zwillingskröte" };
        twin.AsObject().Remove("image");
        twin["sources"]!.AsArray().Add(new JsonObject { ["source"] = "second-book", ["page"] = 7 });
        entries.Add(twin);

        return new SampleContentPack(pack.ToJsonString(), sample.Images);
    }
}
