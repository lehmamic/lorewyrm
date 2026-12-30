using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class RandomTableApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Srd = "drift-caravan-srd";
    private const string Hoard = "drift-caravan:chance-table:hoard";
    private const string CaptainsChest = "drift-caravan:chance-table:captains-chest";
    private const string Jackal = "drift-caravan:creature:dune-jackal";
    private const string Bead = "drift-caravan:goods:amber-bead";

    private static readonly string Fixtures = Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheGameMasterFindsATableAndPutsItsResultIntoLoot()
    {
        var warnings = await InstallAsync();
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await gameMaster.CreateCampaignAsync("drift-caravan");

        Assert.Contains($"table 'drift-caravan:chance-table:sealed-crate' names '{CaptainsChest}', which no installed pack has", warnings);
        var found = (await gameMaster.GraphQLAsync(
            """
            query($campaignId: ID!) {
              compendiumEntries(systemId: "drift-caravan", campaignId: $campaignId, onlyRollTables: true, first: 50) {
                edges { node { id rollTable } }
              }
            }
            """,
            new { campaignId })).GetProperty("data").GetProperty("compendiumEntries").GetProperty("edges").EnumerateArray()
            .ToDictionary(
                edge => edge.GetProperty("node").GetProperty("id").GetString()!,
                edge => edge.GetProperty("node").GetProperty("rollTable").GetString()!);
        Assert.Equal("1d100", JsonDocument.Parse(found[Hoard]).RootElement.GetProperty("dice").GetString());
        Assert.DoesNotContain(CaptainsChest, found.Keys);
        Assert.DoesNotContain(Bead, found.Keys);

        var encounter = (await MutateAsync(
            gameMaster,
            "createEncounter",
            "encounter { id combatants { id } }",
            new { campaignId, title = "Ambush", combatants = new[] { new { name = "Jackal", entryId = Jackal, side = "ENEMY", quantity = 2 } } }))
            .GetProperty("encounter");
        var id = encounter.GetProperty("id").GetString();
        var combatantId = encounter.GetProperty("combatants")[0].GetProperty("id").GetString();
        const string CombatantFields = "encounter { combatants { loot { entryId text count carriers } } }";
        await MutateAsync(gameMaster, "changeCombatantLoot", CombatantFields, new
        {
            id,
            combatantId,
            add = new object[] { new { entryId = Bead, count = 3 }, new { text = "12 MK" } },
        });
        var changed = await MutateAsync(gameMaster, "changeCombatantLoot", CombatantFields, new
        {
            id,
            combatantId,
            add = new object[] { new { text = "4 kn", carriers = 1 } },
            remove = new object[] { new { text = "12 MK" } },
        });
        Assert.Equal(
            [(Bead, null, 3), (null, "4 kn", 1)],
            changed.GetProperty("encounter").GetProperty("combatants")[0].GetProperty("loot").EnumerateArray().Select(Item));

        var npcId = (await MutateAsync(gameMaster, "createArticle", "article { id }", new { campaignId, name = "Vex", category = "PERSON" }))
            .GetProperty("article").GetProperty("id").GetString();
        const string NpcFields = "article { npc { loot { entryId text count } } }";
        await MutateAsync(gameMaster, "changeNpcLoot", NpcFields, new { id = npcId, add = new[] { new { entryId = Bead } } });
        var npc = await MutateAsync(gameMaster, "changeNpcLoot", NpcFields, new
        {
            id = npcId,
            add = new[] { new { text = "A map" } },
            remove = new[] { new { entryId = Bead } },
        });
        Assert.Equal(
            [(null, "A map", 1)],
            npc.GetProperty("article").GetProperty("npc").GetProperty("loot").EnumerateArray().Select(Item));

        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString());
        var refused = await stranger.GraphQLAsync(
            "mutation($input: ChangeNpcLootInput!) { changeNpcLoot(input: $input) { article { id } } }",
            new { input = new { id = npcId, add = new[] { new { text = "Sand" } } } },
            allowErrors: true);
        Assert.True(refused.TryGetProperty("errors", out _), refused.ToString());
    }

    private static (string?, string?, int) Item(JsonElement item) =>
        (item.GetProperty("entryId").GetString(), item.GetProperty("text").GetString(), item.GetProperty("count").GetInt32());

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string fields, object input)
    {
        var type = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await client.GraphQLAsync(
            $$"""mutation($input: {{type}}!) { {{mutation}}(input: $input) { {{fields}} errors { ... on Error { message } } } }""",
            new { input });
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
        return payload;
    }

    private async Task<IReadOnlyList<string>> InstallAsync()
    {
        var dist = Path.Combine(Fixtures, "plugins", "drift-caravan", "dist");
        var files = new List<(string, byte[])>();
        foreach (var file in (string[])["manifest.json", "system.js", "pack.json", $"compendium/{Srd}/pack.json"])
        {
            files.Add((file, await File.ReadAllBytesAsync(Path.Combine(dist, file), Token)));
        }

        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of([.. files]));
        Assert.True(status == HttpStatusCode.OK, body.ToString());

        var book = await File.ReadAllBytesAsync(Path.Combine(Fixtures, "content-packs", "drift-caravan-book", "pack.json"), Token);
        var (bookStatus, bookBody) = await administrator.UploadPackageAsync(ContentPackArchive.Of(("pack.json", book)));
        Assert.True(bookStatus == HttpStatusCode.OK, bookBody.ToString());

        return [.. body.GetProperty("warnings").EnumerateArray().Select(warning => warning.GetString()!)];
    }
}
