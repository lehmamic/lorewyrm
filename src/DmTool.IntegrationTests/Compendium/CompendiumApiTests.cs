using System.Net;
using System.Text.Json;
using DmTool.Infrastructure.Compendium;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.IntegrationTests.Api;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class CompendiumApiTests(SamplePacksFixture fixture) : IClassFixture<SamplePacksFixture>
{
    private ApiFactory Api => fixture.Api;

    private const string Character =
        """{"systemId":"dnd-2024","values":{"int":12},"choices":{},"entries":[{"id":"dnd-2024:spell:ember-dart"}]}""";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ImportsTheContentPacksAtStartAndListsOnlyTheRequestedSystem()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync(
            """{ compendiumEntries(systemId: "mausritter") { totalCount nodes { id systemId type slug name sources { source kind } } } }""");

        var connection = result.GetProperty("data").GetProperty("compendiumEntries");
        Assert.Equal(1, connection.GetProperty("totalCount").GetInt32());
        var entry = Assert.Single(connection.GetProperty("nodes").EnumerateArray());
        Assert.Equal(("mausritter:item:twig-spear", "item", "twig-spear"), (
            entry.GetProperty("id").GetString(), entry.GetProperty("type").GetString(), entry.GetProperty("slug").GetString()));
        Assert.Equal("srd", entry.GetProperty("sources")[0].GetProperty("kind").GetString());
    }

    [Fact]
    public async Task PagesWithCursors()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);
        const string query =
            """
            query($after: String, $campaignId: ID) {
              compendiumEntries(systemId: "dnd-2024", first: 3, after: $after, campaignId: $campaignId) {
                totalCount
                pageInfo { hasNextPage endCursor }
                nodes { id }
              }
            }
            """;

        var first = (await client.GraphQLAsync(query, new { campaignId })).GetProperty("data").GetProperty("compendiumEntries");
        var cursor = first.GetProperty("pageInfo").GetProperty("endCursor").GetString();
        var second = (await client.GraphQLAsync(query, new { after = cursor, campaignId })).GetProperty("data").GetProperty("compendiumEntries");

        Assert.Equal(5, first.GetProperty("totalCount").GetInt32());
        Assert.True(first.GetProperty("pageInfo").GetProperty("hasNextPage").GetBoolean());
        Assert.False(second.GetProperty("pageInfo").GetProperty("hasNextPage").GetBoolean());
        var ids = Ids(first).Concat(Ids(second)).ToArray();
        Assert.Equal(5, ids.Distinct().Count());
        Assert.Equal(
            ["cave-toad", "ember-dart", "frost-veil", "keen-caster", "sample-rule"], ids.Select(id => id!.Split(':')[2]));
    }

    [Fact]
    public async Task ResolvesIdsAcrossSystemsWithTextImageAndRolls()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);

        var result = await client.GraphQLAsync(
            """
            query($campaignId: ID) {
              compendiumEntriesByIds(campaignId: $campaignId, ids: ["mausritter:item:twig-spear", "dnd-2024:monster:cave-toad"], locale: "de") {
                id name description language restricted textSource imageUrl imageAlt rolls data
              }
            }
            """,
            new { campaignId });

        var entries = result.GetProperty("data").GetProperty("compendiumEntriesByIds").EnumerateArray().ToArray();
        Assert.Equal(["mausritter:item:twig-spear", "dnd-2024:monster:cave-toad"], entries.Select(entry => entry.GetProperty("id").GetString()));
        var toad = entries[1];
        Assert.Equal(("Höhlenkröte", "de", false, "sample-book"), (
            toad.GetProperty("name").GetString(), toad.GetProperty("language").GetString(),
            toad.GetProperty("restricted").GetBoolean(), toad.GetProperty("textSource").GetString()));
        Assert.Equal("bite", JsonDocument.Parse(toad.GetProperty("rolls").GetString()!).RootElement[0].GetProperty("id").GetString());
        Assert.Equal(11, JsonDocument.Parse(toad.GetProperty("data").GetString()!).RootElement.GetProperty("ac").GetInt32());

        using var image = await client.GetAsync(toad.GetProperty("imageUrl").GetString(), Token);
        Assert.Equal(HttpStatusCode.OK, image.StatusCode);
        Assert.Equal("image/png", image.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task ReturnsTheRarityOfAnOpenEntryOnly()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);
        const string query =
            """
            query($campaignId: ID) {
              compendiumEntriesByIds(campaignId: $campaignId, ids: ["dnd-2024:monster:cave-toad", "mausritter:item:twig-spear"], locale: "de") {
                rarity { level name }
              }
            }
            """;

        var open = (await client.GraphQLAsync(query, new { campaignId })).GetProperty("data").GetProperty("compendiumEntriesByIds");
        var locked = (await client.GraphQLAsync(query)).GetProperty("data").GetProperty("compendiumEntriesByIds");

        var rarity = open[0].GetProperty("rarity");
        Assert.Equal((3, "Selten"), (rarity.GetProperty("level").GetInt32(), rarity.GetProperty("name").GetString()));
        Assert.Equal(JsonValueKind.Null, open[1].GetProperty("rarity").ValueKind);
        Assert.Equal(JsonValueKind.Null, locked[0].GetProperty("rarity").ValueKind);
    }

    [Fact]
    public async Task ReturnsTheViewOfAnOpenEntryOnly()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);
        string[] ids = ["dnd-2024:monster:cave-toad", "mausritter:item:twig-spear"];
        const string query =
            """
            query($campaignId: ID, $ids: [String!]!) {
              compendiumEntriesByIds(campaignId: $campaignId, ids: $ids) { view }
            }
            """;

        var open = (await client.GraphQLAsync(query, new { campaignId, ids })).GetProperty("data").GetProperty("compendiumEntriesByIds");
        var locked = (await client.GraphQLAsync(query, new { ids })).GetProperty("data").GetProperty("compendiumEntriesByIds");

        var view = JsonDocument.Parse(open[0].GetProperty("view").GetString()!).RootElement;
        Assert.Equal("abilities.str.score", view.GetProperty("scores")[0].GetProperty("score").GetString());
        Assert.Equal(JsonValueKind.Null, open[1].GetProperty("view").ValueKind);
        Assert.Equal(JsonValueKind.Null, locked[0].GetProperty("view").ValueKind);
    }

    [Fact]
    public async Task ReturnsTheThemeOfAnOpenEntryWithAndWithoutACampaign()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);
        string[] ids = ["dnd-2024:monster:cave-toad", "dnd-2024:spell:ember-dart", "mausritter:item:twig-spear"];
        const string query =
            """
            query($campaignId: ID, $ids: [String!]!) {
              compendiumEntriesByIds(campaignId: $campaignId, ids: $ids) { restricted theme }
            }
            """;

        var inCampaign = (await client.GraphQLAsync(query, new { campaignId, ids })).GetProperty("data").GetProperty("compendiumEntriesByIds");
        var outside = (await client.GraphQLAsync(query, new { ids })).GetProperty("data").GetProperty("compendiumEntriesByIds");

        Assert.All([inCampaign[0], inCampaign[1], outside[1]], entry =>
            Assert.Equal("serif", JsonDocument.Parse(entry.GetProperty("theme").GetString()!).RootElement.GetProperty("headingFont").GetString()));
        Assert.True(outside[0].GetProperty("restricted").GetBoolean());
        Assert.Equal(JsonValueKind.Null, outside[0].GetProperty("theme").ValueKind);
        Assert.Equal(JsonValueKind.Null, inCampaign[2].GetProperty("theme").ValueKind);
    }

    [Fact]
    public async Task ReadsTheViewsOfTheLargestPage()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync(
            """{ compendiumEntries(systemId: "dnd-2024", types: ["spell"], first: 200) { edges { node { id view } } } }""");

        var edges = result.GetProperty("data").GetProperty("compendiumEntries").GetProperty("edges").EnumerateArray().ToArray();
        Assert.NotEmpty(edges);
        Assert.All(edges, edge => Assert.Equal(JsonValueKind.String, edge.GetProperty("node").GetProperty("view").ValueKind));
    }

    [Fact]
    public async Task AgentsGetNoViews()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());

        var page = await client.CallToolAsync("search_compendium", new { systemId = "dnd-2024", types = new[] { "spell" } });
        var entries = await client.CallToolAsync("get_compendium_entries", new { ids = new[] { "dnd-2024:spell:ember-dart" } });

        Assert.Contains("ember-dart", page.GetRawText(), StringComparison.Ordinal);
        Assert.Contains("ember-dart", entries.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("\"view\"", page.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("\"view\"", entries.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ChecksPrerequisites()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);

        var result = await client.GraphQLAsync(
            """
            query($character: String!, $campaignId: ID) {
              checkPrerequisites(entryIds: ["dnd-2024:feat:keen-caster"], character: $character, campaignId: $campaignId) {
                entryId found met unmet { description condition }
              }
            }
            """,
            new { character = Character, campaignId });

        var check = Assert.Single(result.GetProperty("data").GetProperty("checkPrerequisites").EnumerateArray());
        Assert.False(check.GetProperty("met").GetBoolean());
        Assert.Equal("int at least 13", Assert.Single(check.GetProperty("unmet").EnumerateArray()).GetProperty("description").GetString());
    }

    [Fact]
    public async Task RejectsAMalformedSystemIdWithAValidationError()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync("""{ compendiumEntries(systemId: "Not A System") { totalCount } }""", allowErrors: true);

        Assert.Equal("INVALID", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    [Fact]
    public async Task ImportingTheSamePacksAgainChangesNothing()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        await client.GraphQLAsync("""{ compendiumEntries(systemId: "dnd-2024") { totalCount } }""");
        var entries = Api.Database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        var before = await entries.Find(_ => true).ToListAsync(Token);
        var startup = Api.Services.GetServices<IHostedService>().OfType<CompendiumPackStartup>().Single();

        await startup.StartAsync(Token);

        var after = await entries.Find(_ => true).ToListAsync(Token);
        Assert.Equal(6, after.Count);
        Assert.Equal(before.Select(entry => (entry.Id, entry.ContentHash)), after.Select(entry => (entry.Id, entry.ContentHash)));
    }

    [Fact]
    public async Task McpSearchesTheCompendiumOfOneSystem()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = BookClient.ToGuid(await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook));

        var result = await client.CallToolAsync("search_compendium", new { systemId = "dnd-2024", search = "frost", locale = "de", campaignId });

        var entry = Assert.Single(result.GetProperty("entries").EnumerateArray());
        Assert.Equal(("dnd-2024:spell:frost-veil", "Frostschleier"), (entry.GetProperty("id").GetString(), entry.GetProperty("name").GetString()));
    }

    [Fact]
    public async Task McpResolvesEntriesAcrossSystems()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = BookClient.ToGuid(await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook));

        var result = await client.CallToolAsync(
            "get_compendium_entries", new { ids = new[] { "dnd-2024:spell:ember-dart", "mausritter:item:twig-spear" }, campaignId });

        Assert.Equal(2, result.GetArrayLength());
    }

    [Fact]
    public async Task McpChecksPrerequisites()
    {
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = BookClient.ToGuid(await Api.CreateCampaignWithBooksAsync(client, BookClient.SampleBook));

        var result = await client.CallToolAsync(
            "check_prerequisites",
            new { entryIds = new[] { "dnd-2024:feat:keen-caster" }, character = JsonDocument.Parse(Character).RootElement, campaignId });

        var check = result[0];
        Assert.False(check.GetProperty("met").GetBoolean());
        Assert.Equal("""{"value":"int","min":13}""", check.GetProperty("unmet")[0].GetProperty("condition").GetString());
    }

    private static IEnumerable<string> Ids(JsonElement connection) =>
        connection.GetProperty("nodes").EnumerateArray().Select(node => node.GetProperty("id").GetString()!);
}
