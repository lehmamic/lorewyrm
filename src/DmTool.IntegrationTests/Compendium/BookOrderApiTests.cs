using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.RulePlugins;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class BookOrderApiTests(BookOrderApiTests.TwoPacks fixture) : IClassFixture<BookOrderApiTests.TwoPacks>
{
    private const string Handbook = "dnd-2024:sample-book";
    private const string Almanac = "dnd-2024:almanac";
    private const string Toad = "dnd-2024:monster:cave-toad";

    private ApiFactory Api => fixture.Api;

    [Fact]
    public void TheUploadNamesTheContradictionWithBothLinks()
    {
        var conflict = Assert.Single(fixture.Conflicts.EnumerateArray());

        Assert.Equal((Toad, "almanac", "sample-book"), (Text(conflict, "entryId"), Text(conflict, "shownSource"), Text(conflict, "replacedSource")));
        Assert.EndsWith("/compendium/entries/dnd-2024%3Amonster%3Acave-toad?version=almanac", Text(conflict, "shownUrl"), StringComparison.Ordinal);
        Assert.EndsWith("?version=sample-book", Text(conflict, "replacedUrl"), StringComparison.Ordinal);
    }

    [Fact]
    public async Task TheNewestBookWinsUntilTheGameMasterOrdersThem()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaign = await Api.CreateCampaignWithBooksAsync(gameMaster, Handbook, Almanac);
        await Api.JoinAsync(campaign, player);

        Assert.Equal([(Almanac, "2025-01"), (Handbook, null)], Books(await ReadAsync(player, campaign)));
        Assert.Equal(("almanac", "sample-book"), Versions(await ReadAsync(player, campaign)));

        var ordered = await OrderAsync(gameMaster, campaign, Handbook, Almanac);
        Assert.Equal(JsonValueKind.Null, ordered.GetProperty("errors").ValueKind);

        var data = await ReadAsync(player, campaign);
        Assert.True(data.GetProperty("campaign").GetProperty("hasBookOrder").GetBoolean());
        Assert.Equal([Handbook, Almanac], Books(data).Select(book => book.Id));
        Assert.Equal(("sample-book", "sample-book"), Versions(data));
        var conflict = Assert.Single(data.GetProperty("campaign").GetProperty("bookConflicts").EnumerateArray());
        Assert.Equal((Handbook, Almanac), (Text(conflict, "shownBookId"), Text(conflict, "replacedBookId")));
        Assert.Equal(Toad, Text(Assert.Single(conflict.GetProperty("entries").EnumerateArray()), "entryId"));

        await OrderAsync(gameMaster, campaign);
        Assert.False((await ReadAsync(player, campaign)).GetProperty("campaign").GetProperty("hasBookOrder").GetBoolean());
    }

    [Fact]
    public async Task APlayerCannotOrderAndAClosedVersionStaysHidden()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaign = await Api.CreateCampaignWithBooksAsync(gameMaster, Almanac);
        await Api.JoinAsync(campaign, player);

        var data = await ReadAsync(player, campaign);
        Assert.Equal(("almanac", "almanac"), Versions(data));
        Assert.Empty(data.GetProperty("campaign").GetProperty("bookConflicts").EnumerateArray());

        var refused = await player.GraphQLAsync(Mutation, new { input = new { campaignId = campaign, bookIds = new[] { Almanac } } }, allowErrors: true);
        Assert.Equal("FORBIDDEN", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());

        var closed = await OrderAsync(gameMaster, campaign, Handbook);
        Assert.NotEmpty(closed.GetProperty("errors").EnumerateArray());
    }

    private const string Mutation =
        """
        mutation($input: OrderCampaignBooksInput!) {
          orderCampaignBooks(input: $input) { campaign { hasBookOrder } errors { ... on Error { message } } }
        }
        """;

    private static string? Text(JsonElement element, string property) => element.GetProperty(property).GetString();

    private static async Task<JsonElement> OrderAsync(HttpClient client, string campaignId, params string[] bookIds) =>
        (await client.GraphQLAsync(Mutation, new { input = new { campaignId, bookIds } }))
        .GetProperty("data").GetProperty("orderCampaignBooks");

    private static async Task<JsonElement> ReadAsync(HttpClient client, string campaignId) =>
        (await client.GraphQLAsync(
            """
            query($id: ID!, $ids: [String!]!) {
              campaign(id: $id) {
                hasBookOrder
                books { bookId published }
                bookConflicts { shownBookId replacedBookId entries { entryId name } }
              }
              shown: compendiumEntriesByIds(ids: $ids, campaignId: $id) { textSource }
              handbook: compendiumEntriesByIds(ids: $ids, campaignId: $id, preferredSource: "sample-book") { textSource }
            }
            """,
            new { id = campaignId, ids = new[] { Toad } })).GetProperty("data");

    private static (string? Shown, string? Handbook) Versions(JsonElement data) =>
        (Text(data.GetProperty("shown")[0], "textSource"), Text(data.GetProperty("handbook")[0], "textSource"));

    private static IEnumerable<(string? Id, string? Published)> Books(JsonElement data) =>
        data.GetProperty("campaign").GetProperty("books").EnumerateArray().Select(book => (Text(book, "bookId"), Text(book, "published")));

    private HttpClient NewUser() => Api.CreateClientFor(Guid.NewGuid().ToString());

    public sealed class TwoPacks : IAsyncLifetime
    {
        public ApiFactory Api { get; } = new() { PackPath = string.Empty, BundlesBringTheirCompendium = false };

        public JsonElement Conflicts { get; private set; }

        public async ValueTask InitializeAsync()
        {
            await Api.InitializeAsync();
            var sample = SampleContentPack.Load(SampleContentPack.Dnd);
            await UploadAsync(sample);
            Conflicts = (await UploadAsync(Reprint(sample.Pack))).GetProperty("ruleConflicts");
        }

        public ValueTask DisposeAsync() => Api.DisposeAsync();

        private static SampleContentPack Reprint(string sample)
        {
            var pack = JsonNode.Parse(sample.Replace("sample-book", "almanac", StringComparison.Ordinal))!;
            pack["manifest"]!["id"] = "almanac-pack";
            pack["manifest"]!["sources"]!.AsArray().Single(source => (string?)source!["id"] == "almanac")!["published"] = "2025-01";
            pack.AsObject().Remove("books");
            var toad = pack["entries"]!.AsArray().Single(entry => (string?)entry!["id"] == Toad)!;
            toad.AsObject().Remove("image");
            toad["data"]!["bonus"] = 7;
            return new SampleContentPack(pack.ToJsonString(), new Dictionary<string, byte[]>());
        }

        private async Task<JsonElement> UploadAsync(SampleContentPack pack)
        {
            var token = TestContext.Current.CancellationToken;
            using var administrator = Api.CreateAdministratorClient();
            using var content = new ByteArrayContent(ContentPackArchive.Of(pack));
            content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
            using var response = await administrator.PostAsync("/admin/content-packs", content, token);
            var body = await response.Content.ReadAsStringAsync(token);
            Assert.True(response.IsSuccessStatusCode, body);
            using var document = JsonDocument.Parse(body);
            return document.RootElement.Clone();
        }
    }
}
