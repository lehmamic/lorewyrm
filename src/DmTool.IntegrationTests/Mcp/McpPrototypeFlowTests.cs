using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpPrototypeFlowTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    [Fact]
    public async Task AGameMasterPreparesASessionWithAnEncounter()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var worldId = Id(await gameMaster.CallToolAsync("create_world", new { kind = "Own", name = "Aerthos" }));
        var campaign = await gameMaster.CallToolAsync("create_campaign", new
        {
            worldId, name = "The Sunken Crown", ruleSystemId = "dnd-2024", partyName = "Lanterns", plannedPlayers = new[] { "Gus" },
        });
        var campaignId = Id(campaign);
        Assert.Equal("Lanterns", campaign.GetProperty("party").GetProperty("name").GetString());
        Assert.Equal("Gus", campaign.GetProperty("party").GetProperty("plannedPlayers")[0].GetString());

        await JoinAsync(gameMaster, player, campaignId);
        await FinishCharacterAsync(player, campaignId);
        var character = Assert.Single(
            (await gameMaster.CallToolAsync("list_campaign_characters", new { campaignId })).EnumerateArray());
        Assert.Equal(("Mira", 1), (character.GetProperty("name").GetString(), character.GetProperty("level").GetInt32()));
        Assert.Equal(
            1, (await player.CallToolAsync("get_character", new { characterId = Id(character) })).GetProperty("level").GetInt32());
        Assert.Contains(
            "Gus", (await gameMaster.CallToolAsync("list_known_people", new { })).ToString(), StringComparison.Ordinal);

        var sceneId = Id(await gameMaster.CallToolAsync("create_article", new { campaignId, name = "The bridge", category = "Scene" }));
        var npcId = Id(await gameMaster.CallToolAsync("create_article", new { campaignId, name = "Vex", category = "Person" }));
        var sessionId = Id(await gameMaster.CallToolAsync("create_session", new { campaignId, title = "Session 1" }));

        await PrepareEncounterAsync(gameMaster, campaignId, sceneId, sessionId, npcId);
        await PrepareSessionAsync(gameMaster, player, sessionId, sceneId);
    }

    [Fact]
    public async Task ThePersonOfAWikiGetsARoleAndAFaction()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = Id(await client.CallToolAsync("create_world", new { kind = "Own", name = "Aerthos" }));
        var guild = Id(await client.CallToolAsync("create_article", new { worldId, name = "Guild", category = "Organisation" }));
        var articleId = Id(await client.CallToolAsync("create_article", new { worldId, name = "Mira", category = "Person" }));

        var updated = await client.CallToolAsync("update_article", new
        {
            articleId, name = "Mira", category = "Person", status = "Draft", role = "Harbour master",
            references = new[] { new { field = "faction", targetId = guild } },
        });

        Assert.Equal("Harbour master", updated.GetProperty("role").GetString());
        Assert.Equal(
            "faction", Assert.Single(updated.GetProperty("references").EnumerateArray()).GetProperty("field").GetString());
    }

    [Fact]
    public async Task DatesAreReadWithAndWithoutSecondsAndExplainedWhenInvalid()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = Id(await gameMaster.CallToolAsync("create_world", new { kind = "Own", name = "Aerthos" }));
        var campaignId = Id(await gameMaster.CallToolAsync(
            "create_campaign", new { worldId, name = "The Sunken Crown", ruleSystemId = "dnd-2024" }));

        foreach (var date in new[] { "2026-12-04T19:00", "2026-12-04T19:00:00" })
        {
            var session = await gameMaster.CallToolAsync("create_session", new { campaignId, title = "One", date });
            Assert.Equal("2026-12-04T19:00:00", session.GetProperty("date").GetString());
        }

        var (isError, text) = await gameMaster.TryCallToolAsync("create_session", new { campaignId, title = "Two", date = "next Friday" });
        Assert.True(isError);
        Assert.Contains("'next Friday' is not a date and time. Write it like 2026-12-04T19:00", text, StringComparison.Ordinal);
        Assert.Equal(2, (await gameMaster.CallToolAsync("list_sessions", new { campaignId })).GetArrayLength());
    }

    private async Task PrepareEncounterAsync(HttpClient gameMaster, Guid campaignId, Guid sceneId, Guid sessionId, Guid npcId)
    {
        var statblockId = Id(await gameMaster.CallToolAsync(
            "create_statblock", new { campaignId, name = "Dock guard", data = new { cr = "1/2", hp = 12 } }));
        var encounterId = Id(await gameMaster.CallToolAsync("create_encounter", new { campaignId, title = "Ambush", sceneId }));

        var filled = await gameMaster.CallToolAsync("change_encounter_combatants", new
        {
            encounterId,
            combatants = new object[]
            {
                new { name = "Guard", statblockId, side = "Enemy", quantity = 2, loot = new[] { new { text = "2d6 gold" } } },
            },
        });
        var guard = filled.GetProperty("combatants")[0];
        var changed = await gameMaster.CallToolAsync("change_encounter_combatants", new
        {
            encounterId,
            combatants = new object[]
            {
                new { id = Id(guard), name = "Guard", statblockId, side = "Enemy", quantity = 3 },
                new { name = "Vex", npcId, side = "Ally", quantity = 1 },
            },
        });
        Assert.Equal(Id(guard), Id(changed.GetProperty("combatants")[0]));
        Assert.Equal(npcId, changed.GetProperty("combatants")[1].GetProperty("npcId").GetGuid());

        var linked = await gameMaster.CallToolAsync("link_encounter_to_session", new { encounterId, sessionId });
        Assert.Equal((sceneId, sessionId), (Id(linked.GetProperty("scene")), Id(linked.GetProperty("session"))));

        var rating = Assert.Single(
            (await gameMaster.CallToolAsync("rate_saved_encounters", new { encounterIds = new[] { encounterId } })).EnumerateArray());
        Assert.True(rating.TryGetProperty("difficulty", out var difficulty) && difficulty.ValueKind == JsonValueKind.Object, rating.ToString());

        var nobody = await gameMaster.CallToolAsync(
            "change_encounter_participants", new { encounterId, characterIds = Array.Empty<Guid>() });
        Assert.False(nobody.GetProperty("usesActiveParty").GetBoolean());
        Assert.True((await gameMaster.CallToolAsync("change_encounter_participants", new { encounterId }))
            .GetProperty("usesActiveParty").GetBoolean());

        await gameMaster.CallToolAsync("delete_encounter", new { encounterId });
        Assert.Empty((await gameMaster.CallToolAsync("list_encounters", new { campaignId })).EnumerateArray());
        await gameMaster.CallToolAsync("restore_encounter", new { encounterId });
        Assert.Equal(
            "The ambush",
            (await gameMaster.CallToolAsync("rename_encounter", new { encounterId, title = "The ambush" })).GetProperty("title").GetString());

        var (isError, text) = await gameMaster.TryCallToolAsync("change_encounter_combatants", new
        {
            encounterId, combatants = new[] { new { name = "Toad", entryId = CaveToad, statblockId, side = "Enemy", quantity = 1 } },
        });
        Assert.True(isError);
        Assert.Contains("exactly one of", text, StringComparison.Ordinal);
    }

    private static async Task PrepareSessionAsync(HttpClient gameMaster, HttpClient player, Guid sessionId, Guid sceneId)
    {
        var planned = await gameMaster.CallToolAsync(
            "change_session_prep_tasks", new { sessionId, tasks = new[] { new { text = "Print maps", isDone = false } } });
        var task = planned.GetProperty("plan").GetProperty("prepTasks")[0];
        var done = await gameMaster.CallToolAsync("change_session_prep_tasks", new
        {
            sessionId,
            tasks = new object[] { new { id = Id(task), text = "Print maps", isDone = true }, new { text = "Buy snacks", isDone = false } },
        });
        Assert.Equal(Id(task), Id(done.GetProperty("plan").GetProperty("prepTasks")[0]));
        Assert.Equal(2, done.GetProperty("plan").GetProperty("prepTasks").GetArrayLength());
        var scenes = await gameMaster.CallToolAsync(
            "change_session_scenes", new { sessionId, startSceneId = sceneId, expectedSceneIds = new[] { sceneId } });
        Assert.Equal(sceneId, Id(scenes.GetProperty("plan").GetProperty("startScene")));

        var poll = await gameMaster.CallToolAsync(
            "open_date_poll", new { sessionId, dates = new[] { "2026-12-04T19:00", "2026-12-11T19:00" } });
        var proposalId = Id(poll.GetProperty("proposals")[0]);
        await player.CallToolAsync("vote_on_session_date", new { sessionId, proposalId, vote = "Yes" });
        await gameMaster.CallToolAsync("add_date_proposal", new { sessionId, date = "2026-12-18T19:00" });
        var polled = await gameMaster.CallToolAsync("get_session", new { sessionId });
        Assert.Equal(3, polled.GetProperty("proposals").GetArrayLength());
        Assert.Equal("Yes", polled.GetProperty("proposals")[0].GetProperty("votes")[0].GetProperty("vote").GetString());

        var fixedSession = await gameMaster.CallToolAsync("fix_session_date", new { sessionId, proposalId });
        Assert.Equal(
            ("Scheduled", "2026-12-04T19:00:00"),
            (fixedSession.GetProperty("status").GetString(), fixedSession.GetProperty("date").GetString()));
    }

    private static async Task JoinAsync(HttpClient gameMaster, HttpClient player, Guid campaignId)
    {
        await gameMaster.CallToolAsync("invite_to_campaign", new { campaignId, name = "Gus" });
        var token = (await gameMaster.CallToolAsync("list_campaign_members", new { campaignId }))
            .GetProperty("invitations")[0].GetProperty("token").GetString();
        await player.GraphQLAsync(
            "mutation($token: String!) { acceptInvitation(input: { token: $token }) { invitation { viewerIsMember } } }", new { token });
    }

    private static async Task FinishCharacterAsync(HttpClient player, Guid campaignId)
    {
        var campaign = (await player.GraphQLAsync("{ myCampaigns { id } }"))
            .GetProperty("data").GetProperty("myCampaigns").EnumerateArray()
            .Select(item => item.GetProperty("id").GetString()!)
            .Single(id => BookClient.ToGuid(id) == campaignId);

        await player.CreateFinishedCharacterAsync(campaign);
    }

    private static Guid Id(JsonElement item) => item.GetProperty("id").GetGuid();
}
