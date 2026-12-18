using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class RollAndDifficultyApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string ResolvedRolls =
        """
        query($ids: [String!]!, $locale: String!, $campaignId: ID) {
          compendiumEntriesByIds(ids: $ids, campaignId: $campaignId) {
            resolvedRolls(locale: $locale) {
              id type label dice modifier difficulty stat damageType onSuccess text
              damage { id type dice modifier damageType text }
            }
          }
        }
        """;

    [Fact]
    public async Task ResolvesTheRollsOfAMonsterInTheCampaignItWasReadIn()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await factory.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);

        var rolls = await RollsAsync(client, "dnd-2024:monster:cave-toad", "en", campaignId);

        var bite = Assert.Single(rolls);
        Assert.Equal(("bite", "attack", "1d20+3", 3, "1d20+3"), (
            bite.GetProperty("id").GetString(), bite.GetProperty("type").GetString(), bite.GetProperty("dice").GetString(),
            bite.GetProperty("modifier").GetInt32(), bite.GetProperty("text").GetString()));
        Assert.Equal(JsonValueKind.Null, bite.GetProperty("label").ValueKind);
        var damage = Assert.Single(bite.GetProperty("damage").EnumerateArray());
        Assert.Equal(("bite-damage", "damage", "1d6+1", 1, "piercing", "1d6+1 piercing"), (
            damage.GetProperty("id").GetString(), damage.GetProperty("type").GetString(), damage.GetProperty("dice").GetString(),
            damage.GetProperty("modifier").GetInt32(), damage.GetProperty("damageType").GetString(),
            damage.GetProperty("text").GetString()));
    }

    [Theory]
    [InlineData("de", "KON", "SG 13 KON")]
    [InlineData("en", "CON", "DC 13 CON")]
    public async Task ResolvesTheSaveOfASpellInTheRequestedLanguage(string locale, string stat, string text)
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var save = Assert.Single(await RollsAsync(client, "dnd-2024:spell:frost-veil", locale));

        Assert.Equal(("save", "save", 13, stat, "half", text), (
            save.GetProperty("id").GetString(), save.GetProperty("type").GetString(), save.GetProperty("difficulty").GetInt32(),
            save.GetProperty("stat").GetString(), save.GetProperty("onSuccess").GetString(), save.GetProperty("text").GetString()));
    }

    [Fact]
    public async Task RatesAnEncounterWithTheCampaignPlugin()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await factory.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);

        var result = await client.GraphQLAsync(
            """
            query($campaignId: ID!) {
              encounterDifficulty(
                campaignId: $campaignId
                partyLevels: [1, 1, 1, 1]
                opponents: [{ entryId: "dnd-2024:monster:cave-toad", quantity: 2 }]
              ) { rating value thresholds { rating value } }
            }
            """,
            new { campaignId });

        var difficulty = result.GetProperty("data").GetProperty("encounterDifficulty");
        Assert.Equal(("low", 100), (difficulty.GetProperty("rating").GetString(), difficulty.GetProperty("value").GetInt32()));
        Assert.Equal(
            [("low", 200), ("moderate", 300), ("high", 400)],
            difficulty.GetProperty("thresholds").EnumerateArray()
                .Select(threshold => (threshold.GetProperty("rating").GetString(), threshold.GetProperty("value").GetInt32())));
    }

    [Fact]
    public async Task StrangersCannotRateAnEncounterInACampaign()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var campaignId = await owner.CreateCampaignAsync();

        var result = await stranger.GraphQLAsync(
            """
            query($campaignId: ID!) {
              encounterDifficulty(campaignId: $campaignId, partyLevels: [1], opponents: []) { rating }
            }
            """,
            new { campaignId },
            allowErrors: true);

        Assert.True(result.TryGetProperty("errors", out var errors) && errors.GetArrayLength() > 0, result.ToString());
    }

    [Fact]
    public async Task McpDescribesTheRollsOfAnEntry()
    {
        var result = await factory.CallToolAsync(
            "describe_entry_rolls", new { entryId = "dnd-2024:spell:frost-veil", locale = "de" });

        Assert.Equal("SG 13 KON", result[0].GetProperty("text").GetString());
    }

    private static async Task<JsonElement[]> RollsAsync(
        HttpClient client, string id, string locale, string? campaignId = null)
    {
        var result = await client.GraphQLAsync(ResolvedRolls, new { ids = new[] { id }, locale, campaignId });
        var entry = Assert.Single(result.GetProperty("data").GetProperty("compendiumEntriesByIds").EnumerateArray());
        return [.. entry.GetProperty("resolvedRolls").EnumerateArray()];
    }
}
