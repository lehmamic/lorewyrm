using System.Text.Json;
using DmTool.Testing;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class HazardApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Line = "rope-warden:snare:snapping-line";
    private const string Slinger = "rope-warden:war-engine:stone-slinger";

    private const string Fields = "hazards { id name entryId quantity note initiative level } combatants { name }";

    private const string FightFields =
        "run { fights { activeFighterId fighters { fighterId name initiative maximumHitPoints hazardId entryId } } }";

    private static readonly string Fixture = Path.Combine(
        Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "rope-warden", "dist");

    public async ValueTask InitializeAsync() => await factory.InstallFolderAsync(
        Fixture, "manifest.json", "system.js", "pack.json", "compendium/rope-warden-srd/pack.json");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task HazardsStayWhenTheCombatantsChangeAndJoinTheFight()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await host.CreateCampaignAsync("rope-warden");
        await host.JoinAsync(guest, campaignId);

        var created = (await MutateAsync(host, "createEncounter", $"encounter {{ id {Fields} }}", new
        {
            campaignId,
            title = "The gorge",
            hazards = new[] { new { name = "Snapping line", entryId = Line, quantity = 2, initiative = (int?)15 } },
        })).GetProperty("encounter");
        var encounterId = created.GetProperty("id").GetString()!;
        var line = Assert.Single(created.GetProperty("hazards").EnumerateArray());
        Assert.Equal((Line, 2, 15), (
            line.GetProperty("entryId").GetString(), line.GetProperty("quantity").GetInt32(), line.GetProperty("initiative").GetInt32()));

        var filled = (await MutateAsync(host, "changeEncounterCombatants", $"encounter {{ {Fields} }}", new
        {
            id = encounterId,
            combatants = new[] { new { name = "Marten", entryId = "rope-warden:beast:cliff-marten", side = "ENEMY", quantity = 1 } },
        })).GetProperty("encounter");
        Assert.Equal(line.GetRawText(), Assert.Single(filled.GetProperty("hazards").EnumerateArray()).GetRawText());

        var sessionId = (await MutateAsync(host, "createSession", "session { id }", new { campaignId, title = "One" }))
            .GetProperty("session").GetProperty("id").GetString()!;
        var fighters = Fighters(await MutateAsync(
            host, "startSessionFight", $"session {{ {FightFields} }}", new { id = sessionId, encounterId }));
        Assert.Equal(
            [("Snapping line", 15, true), ("Snapping line", 15, true)],
            fighters.Where(IsHazard).Select(fighter => (
                fighter.GetProperty("name").GetString()!,
                fighter.GetProperty("initiative").GetInt32(),
                fighter.GetProperty("maximumHitPoints").ValueKind == JsonValueKind.Null)));

        var changed = (await MutateAsync(host, "changeEncounterHazards", $"encounter {{ {Fields} }}", new
        {
            id = encounterId,
            hazards = new[] { new { name = "Stone slinger", entryId = Slinger, quantity = 1 } },
        })).GetProperty("encounter");
        var slingerId = Assert.Single(changed.GetProperty("hazards").EnumerateArray()).GetProperty("id").GetString();
        var added = Fighters(await MutateAsync(host, "addSessionFighters", $"session {{ {FightFields} }}", new
        {
            id = sessionId,
            encounterId,
            characterIds = Array.Empty<string>(),
            combatants = Array.Empty<object>(),
            hazardIds = new[] { slingerId },
        }));
        var slinger = added.Single(fighter => fighter.GetProperty("name").GetString() == "Stone slinger");
        Assert.Equal((40, slingerId, JsonValueKind.Null), (
            slinger.GetProperty("maximumHitPoints").GetInt32(),
            slinger.GetProperty("hazardId").GetString(),
            slinger.GetProperty("initiative").ValueKind));

        var seen = await guest.GraphQLAsync(
            $$"""
            query($campaign: ID!, $session: ID!) {
              campaign(id: $campaign) { encounters { {{Fields}} } }
              node(id: $session) { ... on Session { {{FightFields}} } }
            }
            """,
            new { campaign = campaignId, session = sessionId });
        Assert.DoesNotContain("Stone slinger", seen.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("Snapping", seen.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task TheAgentChangesHazardsAndKeepsThemWithTheCombatants()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = await host.CreateCampaignAsync("rope-warden");
        var encounterId = (await host.CallToolAsync(
                "create_encounter", new { campaignId = BookClient.ToGuid(campaignId), title = "The gorge" }))
            .GetProperty("id").GetGuid();

        await host.CallToolAsync(
            "change_encounter_hazards",
            new { encounterId, hazards = new[] { new { name = "Snapping line", entryId = Line, quantity = 1 } } });
        var filled = await host.CallToolAsync("change_encounter_combatants", new { encounterId, combatants = Array.Empty<object>() });

        Assert.Equal("Snapping line", Assert.Single(filled.GetProperty("hazards").EnumerateArray()).GetProperty("name").GetString());
        var (isError, text) = await host.TryCallToolAsync(
            "change_encounter_hazards",
            new { encounterId, hazards = new[] { new { name = "Rope", entryId = "rope-warden:rope:hemp-line", quantity = 1 } } });
        Assert.True(isError && text.Contains("war-engine", StringComparison.Ordinal), text);
    }

    private static bool IsHazard(JsonElement fighter) => fighter.GetProperty("hazardId").ValueKind != JsonValueKind.Null;

    private static JsonElement[] Fighters(JsonElement payload) =>
        [.. payload.GetProperty("session").GetProperty("run").GetProperty("fights")[0].GetProperty("fighters").EnumerateArray()];

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string selection, object input)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) {
              {{mutation}}(input: $input) { {{selection}} errors { ... on Error { message } } }
            }
            """,
            new { input });

        Assert.True(result.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object, result.GetRawText());
        var payload = data.GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());
        return payload;
    }
}
