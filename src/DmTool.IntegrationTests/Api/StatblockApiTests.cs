using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class StatblockApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private const string Fields =
        "id name data notes copiedFromEntryId baseEntryId baseStatblockId view(locale: \"de\") { data baseData baseName isBaseAvailable summary }";

    [Fact]
    public async Task CreatesChangesDeletesAndRestores()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();

        var created = await CreateAsync(client, new { campaignId, name = "Guard" });
        Assert.Equal("HG 0 · 10 EP", created.GetProperty("view").GetProperty("summary").GetString());
        var id = created.GetProperty("id").GetString();

        var updated = (await MutateAsync(
            client, "updateStatblock", new { id, name = "Captain", data = """{"cr":"2","saves":["dex"]}""", notes = "Loyal" })).GetProperty("statblock");
        Assert.Equal("HG 2 · 450 EP", updated.GetProperty("view").GetProperty("summary").GetString());

        await client.GraphQLAsync("mutation($id: ID!) { deleteStatblock(input: { id: $id }) { id } }", new { id });
        Assert.Empty(await ListAsync(client, campaignId));

        await MutateAsync(client, "restoreStatblock", new { id });
        var restored = Assert.Single(await ListAsync(client, campaignId));
        Assert.Equal(("Captain", "Loyal"), (restored.GetProperty("name").GetString(), restored.GetProperty("notes").GetString()));
    }

    [Fact]
    public async Task CopiesAMonsterAndRatesAUniqueOne()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await factory.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);

        var copy = (await MutateAsync(
            client, "copyCompendiumEntryToStatblock", new { campaignId, entryId = CaveToad, locale = "de" })).GetProperty("statblock");
        Assert.Equal(("Höhlenkröte", CaveToad), (
            copy.GetProperty("name").GetString(), copy.GetProperty("copiedFromEntryId").GetString()));
        Assert.Equal("HG 1/4 · 50 EP", copy.GetProperty("view").GetProperty("summary").GetString());

        var unique = await CreateAsync(
            client, new { campaignId, name = "Einauge", data = """{"cr":"1/2"}""", baseEntryId = CaveToad });
        var view = unique.GetProperty("view");
        Assert.Equal(("Höhlenkröte", true), (view.GetProperty("baseName").GetString(), view.GetProperty("isBaseAvailable").GetBoolean()));
        Assert.Equal(11, JsonDocument.Parse(view.GetProperty("data").GetString()!).RootElement.GetProperty("ac").GetInt32());

        var rated = await client.GraphQLAsync(
            """
            query($campaignId: ID!, $opponents: [EncounterOpponentInput!]!) {
              encounterDifficulty(campaignId: $campaignId, partyLevels: [1], opponents: $opponents) { value }
            }
            """,
            new
            {
                campaignId,
                opponents = new object[]
                {
                    new { entryId = CaveToad }, new { statblockId = unique.GetProperty("id").GetString(), quantity = 2 },
                },
            });
        Assert.Equal(250, rated.GetProperty("data").GetProperty("encounterDifficulty").GetProperty("value").GetInt32());
    }

    [Fact]
    public async Task ReportsInvalidDataAndALockedBook()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();

        var invalid = await MutateAsync(client, "createStatblock", new { campaignId, name = "Guard", data = """{"luck":1}""" });
        var locked = await MutateAsync(client, "copyCompendiumEntryToStatblock", new { campaignId, entryId = CaveToad });

        Assert.Contains("luck", invalid.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
        Assert.Contains("not unlocked", locked.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task StrangersFindNoStatblock()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var created = await CreateAsync(owner, new { campaignId = await owner.CreateCampaignAsync(), name = "Guard" });

        var read = await stranger.GraphQLAsync(
            "query($id: ID!) { statblock(id: $id) { id } node(id: $id) { id } }", new { id = created.GetProperty("id").GetString() });

        Assert.Equal(JsonValueKind.Null, read.GetProperty("data").GetProperty("statblock").ValueKind);
        Assert.Equal(JsonValueKind.Null, read.GetProperty("data").GetProperty("node").ValueKind);
    }

    private static async Task<JsonElement> CreateAsync(HttpClient client, object input) =>
        (await MutateAsync(client, "createStatblock", input)).GetProperty("statblock");

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input)
    {
        var type = char.ToUpperInvariant(mutation[0]) + mutation[1..];
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{type}}Input!) {
              {{mutation}}(input: $input) { statblock { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input });
        return result.GetProperty("data").GetProperty(mutation);
    }

    private static async Task<JsonElement[]> ListAsync(HttpClient client, string campaignId)
    {
        var result = await client.GraphQLAsync(
            $$"""query($id: ID!) { campaign(id: $id) { statblocks { {{Fields}} } } }""", new { id = campaignId });
        return [.. result.GetProperty("data").GetProperty("campaign").GetProperty("statblocks").EnumerateArray()];
    }
}
