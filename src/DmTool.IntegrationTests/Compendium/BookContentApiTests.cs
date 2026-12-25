using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Compendium;

public sealed class BookContentApiTests(LicensedBooksFixture fixture) : IClassFixture<LicensedBooksFixture>
{
    private const string Query =
        """
        query($campaignId: ID!, $facets: [CompendiumFacetInput!]) {
          compendiumFilters(systemId: "dnd-2024", type: "monster", campaignId: $campaignId) {
            types { type count }
            facets { key values { value count } }
          }
          compendiumEntries(systemId: "dnd-2024", types: ["monster"], facets: $facets, campaignId: $campaignId) { totalCount }
          readableBooks(campaignId: $campaignId) { bookId isLicensed chapters { chapterId sections { sectionId } } }
          bookSection(campaignId: $campaignId, bookId: "dnd-2024:sample-book", chapterId: "creatures", sectionId: "deep-caves") {
            title text imageCampaignId images { file imageId } previous { sectionId } next { sectionId }
          }
          searchBooks(campaignId: $campaignId, search: "glimmerpond") { totalCount nodes { bookId sectionId snippet } }
        }
        """;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private ApiFactory Api => fixture.Api;

    [Fact]
    public async Task ABookIsReadableFromTheUnlockToTheRevoke()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);
        AssertLocked(await Read(player, campaignId));

        await Api.AssignBookAsync(gameMaster, LicensedBooksFixture.FirstBook);
        AssertLocked(await Read(player, campaignId));

        await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, LicensedBooksFixture.FirstBook);
        var open = await Read(player, campaignId);
        AssertOpen(open);
        var image = open.GetProperty("bookSection").GetProperty("images")[0].GetProperty("imageId").GetString();
        var campaign = open.GetProperty("bookSection").GetProperty("imageCampaignId").GetString();
        Assert.Equal(HttpStatusCode.OK, await StatusOf(player, $"/images/{image}?campaignId={campaign}"));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(player, $"/images/{image}"));

        await Api.RevokeBookAsync(gameMaster, LicensedBooksFixture.FirstBook);
        AssertLocked(await Read(player, campaignId));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(player, $"/images/{image}?campaignId={campaign}"));
    }

    [Fact]
    public async Task AnUnlockOpensNoOtherCampaignAndNoStranger()
    {
        using var gameMaster = NewUser();
        using var stranger = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, LicensedBooksFixture.FirstBook);
        AssertOpen(await Read(gameMaster, campaignId));

        AssertLocked(await Read(gameMaster, await gameMaster.CreateCampaignAsync()));

        foreach (var field in new[]
                 {
                     "readableBooks(campaignId: $campaignId) { bookId }",
                     """searchBooks(campaignId: $campaignId, search: "glimmerpond") { totalCount }""",
                     """compendiumFilters(systemId: "dnd-2024", campaignId: $campaignId) { types { type } }""",
                     """bookSection(campaignId: $campaignId, bookId: "dnd-2024:sample-book", chapterId: "creatures", sectionId: "deep-caves") { text }""",
                 })
        {
            var refused = await stranger.GraphQLAsync($"query($campaignId: ID!) {{ {field} }}", new { campaignId }, allowErrors: true);
            Assert.Equal("NOT_FOUND", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        }
    }

    [Fact]
    public async Task WithoutACampaignOnlyAnAdministratorReadsTheBooks()
    {
        const string query =
            """
            {
              readableBooks(systemId: "dnd-2024") { bookId }
              bookSection(bookId: "dnd-2024:sample-book", chapterId: "creatures", sectionId: "deep-caves") {
                text images { imageId campaignId }
              }
              searchBooks(systemId: "dnd-2024", search: "glimmerpond") { totalCount }
            }
            """;
        using var administrator = Api.CreateAdministratorClient();
        using var owner = NewUser();
        await Api.CreateCampaignWithBooksAsync(owner, LicensedBooksFixture.FirstBook);

        var all = (await administrator.GraphQLAsync(query)).GetProperty("data");
        Assert.Equal(2, all.GetProperty("readableBooks").GetArrayLength());
        Assert.Equal(1, all.GetProperty("searchBooks").GetProperty("totalCount").GetInt32());
        var image = all.GetProperty("bookSection").GetProperty("images")[0];
        Assert.Equal(JsonValueKind.Null, image.GetProperty("campaignId").ValueKind);
        var url = $"/images/{image.GetProperty("imageId").GetString()}";
        Assert.Equal(HttpStatusCode.OK, await StatusOf(administrator, url));

        var open = (await owner.GraphQLAsync(query)).GetProperty("data");
        Assert.Equal(
            "dnd-2024:sample-srd", Assert.Single(open.GetProperty("readableBooks").EnumerateArray()).GetProperty("bookId").GetString());
        Assert.Equal(JsonValueKind.Null, open.GetProperty("bookSection").ValueKind);
        Assert.Equal(0, open.GetProperty("searchBooks").GetProperty("totalCount").GetInt32());

        var refused = await administrator.GraphQLAsync("{ readableBooks { bookId } }", allowErrors: true);
        Assert.Equal(1, refused.GetProperty("errors").GetArrayLength());
    }

    [Fact]
    public async Task AnAdministratorReadsInACampaignOnlyTheUnlockedBooks()
    {
        using var administrator = Api.CreateAdministratorClient(Guid.NewGuid().ToString("N"));
        var campaignId = await administrator.CreateCampaignAsync();
        AssertLocked(await Read(administrator, campaignId));

        await administrator.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, LicensedBooksFixture.FirstBook);

        AssertOpen(await Read(administrator, campaignId));
    }

    private static void AssertLocked(JsonElement data)
    {
        Assert.Equal(["rule", "spell"], data.GetProperty("compendiumFilters").GetProperty("types").EnumerateArray()
            .Select(type => type.GetProperty("type").GetString()));
        Assert.Equal(0, data.GetProperty("compendiumFilters").GetProperty("facets").GetArrayLength());
        Assert.Equal(0, data.GetProperty("compendiumEntries").GetProperty("totalCount").GetInt32());
        Assert.Equal("dnd-2024:sample-srd", Assert.Single(data.GetProperty("readableBooks").EnumerateArray()).GetProperty("bookId").GetString());
        Assert.True(!data.TryGetProperty("bookSection", out var section) || section.ValueKind == JsonValueKind.Null);
        Assert.Equal(0, data.GetProperty("searchBooks").GetProperty("totalCount").GetInt32());
        Assert.DoesNotContain("toad", data.ToString(), StringComparison.OrdinalIgnoreCase);
    }

    private static void AssertOpen(JsonElement data)
    {
        var value = data.GetProperty("compendiumFilters").GetProperty("facets")[0].GetProperty("values")[0];
        Assert.Equal(("1/4", 2), (value.GetProperty("value").GetString(), value.GetProperty("count").GetInt32()));
        Assert.Equal(2, data.GetProperty("compendiumEntries").GetProperty("totalCount").GetInt32());
        Assert.Equal(2, data.GetProperty("readableBooks").GetArrayLength());
        Assert.Contains("Cave Toad", data.GetProperty("bookSection").GetProperty("text").GetString(), StringComparison.Ordinal);
        Assert.Equal("schools", data.GetProperty("bookSection").GetProperty("previous").GetProperty("sectionId").GetString());
        var hit = Assert.Single(data.GetProperty("searchBooks").GetProperty("nodes").EnumerateArray());
        Assert.Equal("deep-caves", hit.GetProperty("sectionId").GetString());
    }

    private HttpClient NewUser() => Api.CreateClientFor(Guid.NewGuid().ToString("N"));

    private static async Task<JsonElement> Read(HttpClient client, string campaignId) =>
        (await client.GraphQLAsync(Query, new { campaignId, facets = new[] { new { key = "cr", values = new[] { "1/4" } } } }))
            .GetProperty("data");

    private static async Task<HttpStatusCode> StatusOf(HttpClient client, string url)
    {
        using var response = await client.GetAsync(url, Token);
        return response.StatusCode;
    }
}
