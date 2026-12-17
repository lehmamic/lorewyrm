using System.Net;
using System.Text.Json;
using DmTool.Infrastructure.Compendium;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.IntegrationTests.Api;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class CompendiumApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Character =
        """{"systemId":"dnd-2024","values":{"int":12},"choices":{},"entries":[{"id":"dnd-2024:spell:ember-dart"}]}""";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ImportsTheContentPacksAtStartAndListsOnlyTheRequestedSystem()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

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
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        const string query =
            """
            query($after: String) {
              compendiumEntries(systemId: "dnd-2024", first: 3, after: $after) {
                totalCount
                pageInfo { hasNextPage endCursor }
                nodes { id }
              }
            }
            """;

        var first = (await client.GraphQLAsync(query)).GetProperty("data").GetProperty("compendiumEntries");
        var cursor = first.GetProperty("pageInfo").GetProperty("endCursor").GetString();
        var second = (await client.GraphQLAsync(query, new { after = cursor })).GetProperty("data").GetProperty("compendiumEntries");

        Assert.Equal(5, first.GetProperty("totalCount").GetInt32());
        Assert.True(first.GetProperty("pageInfo").GetProperty("hasNextPage").GetBoolean());
        Assert.False(second.GetProperty("pageInfo").GetProperty("hasNextPage").GetBoolean());
        var ids = Ids(first).Concat(Ids(second)).ToArray();
        Assert.Equal(5, ids.Distinct().Count());
        Assert.Equal(ids.Order(StringComparer.Ordinal), ids);
    }

    [Fact]
    public async Task ResolvesIdsAcrossSystemsWithTextImageAndRolls()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync(
            """
            {
              compendiumEntriesByIds(ids: ["mausritter:item:twig-spear", "dnd-2024:monster:cave-toad"], locale: "de") {
                id name description language restricted textSource imageUrl imageAlt rolls data
              }
            }
            """);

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
    public async Task ChecksPrerequisites()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync(
            """
            query($character: String!) {
              checkPrerequisites(entryIds: ["dnd-2024:feat:keen-caster"], character: $character) {
                entryId found met unmet { description condition }
              }
            }
            """,
            new { character = Character });

        var check = Assert.Single(result.GetProperty("data").GetProperty("checkPrerequisites").EnumerateArray());
        Assert.False(check.GetProperty("met").GetBoolean());
        Assert.Equal("int at least 13", Assert.Single(check.GetProperty("unmet").EnumerateArray()).GetProperty("description").GetString());
    }

    [Fact]
    public async Task RejectsAMalformedSystemIdWithAValidationError()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync("""{ compendiumEntries(systemId: "Not A System") { totalCount } }""", allowErrors: true);

        Assert.Equal("INVALID", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    [Fact]
    public async Task ImportingTheSamePacksAgainChangesNothing()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        await client.GraphQLAsync("""{ compendiumEntries(systemId: "dnd-2024") { totalCount } }""");
        var entries = factory.Database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        var before = await entries.Find(_ => true).ToListAsync(Token);
        var startup = factory.Services.GetServices<IHostedService>().OfType<CompendiumPackStartup>().Single();

        await startup.StartAsync(Token);

        var after = await entries.Find(_ => true).ToListAsync(Token);
        Assert.Equal(6, after.Count);
        Assert.Equal(before.Select(entry => (entry.Id, entry.ContentHash)), after.Select(entry => (entry.Id, entry.ContentHash)));
    }

    [Fact]
    public async Task McpSearchesTheCompendiumOfOneSystem()
    {
        var result = await factory.CallToolAsync("search_compendium", new { systemId = "dnd-2024", search = "frost", locale = "de" });

        var entry = Assert.Single(result.GetProperty("entries").EnumerateArray());
        Assert.Equal(("dnd-2024:spell:frost-veil", "Frostschleier"), (entry.GetProperty("id").GetString(), entry.GetProperty("name").GetString()));
    }

    [Fact]
    public async Task McpResolvesEntriesAcrossSystems()
    {
        var result = await factory.CallToolAsync(
            "get_compendium_entries", new { ids = new[] { "dnd-2024:spell:ember-dart", "mausritter:item:twig-spear" } });

        Assert.Equal(2, result.GetArrayLength());
    }

    [Fact]
    public async Task McpChecksPrerequisites()
    {
        var result = await factory.CallToolAsync(
            "check_prerequisites",
            new { entryIds = new[] { "dnd-2024:feat:keen-caster" }, character = JsonDocument.Parse(Character).RootElement });

        var check = result[0];
        Assert.False(check.GetProperty("met").GetBoolean());
        Assert.Equal("""{"value":"int","min":13}""", check.GetProperty("unmet")[0].GetProperty("condition").GetString());
    }

    private static IEnumerable<string> Ids(JsonElement connection) =>
        connection.GetProperty("nodes").EnumerateArray().Select(node => node.GetProperty("id").GetString()!);
}
