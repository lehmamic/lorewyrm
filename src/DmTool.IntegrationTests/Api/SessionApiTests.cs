using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class SessionApiTests(SharedApi factory)
{
    private const string Fields =
        """
        id title status date canReopenPoll viewerCanEdit viewerCanVote
        proposals { proposalId date proposedBy { displayName } votes { userId vote } }
        plan { prepTasks { taskId text isDone } guestWorld { worldId name } }
        run {
          path { stepId sceneId sceneName isSceneAvailable note at } notes npcs { sceneId npcId name } absentCharacterIds
          fights {
            encounterId round activeFighterId endedAt
            fighters { fighterId name number side groupKey initiative damage conditions { entryId level } isOut entryId statblockId npcId }
            removedFighters { fighterId name }
            lootMarks { fighterId entryId text number rolls isHandedOut characterId }
          }
        }
        """;

    [Fact]
    public async Task RunsADatePollFromTheRhythmToTheFixedDate()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await host.CreateCampaignAsync();
        await JoinAsync(host, guest, campaignId);
        await host.GraphQLAsync(
            "mutation($input: ChangeCampaignRhythmInput!) { changeCampaignRhythm(input: $input) { campaign { id } } }",
            new { input = new { id = campaignId, rhythm = new { kind = "WEEKLY", slots = new[] { new { day = "FRIDAY", time = "19:00:00", weeks = Array.Empty<string>() } } } } });

        var free = (await host.GraphQLAsync(
                """query($id: ID!) { campaign(id: $id) { freeSessionDates(after: "2099-12-01T09:00:00", first: 2) } }""",
                new { id = campaignId }))
            .GetProperty("data").GetProperty("campaign").GetProperty("freeSessionDates")
            .EnumerateArray().Select(date => date.GetString()!).ToArray();
        Assert.Equal(["2099-12-04T19:00:00", "2099-12-11T19:00:00"], free);

        var created = await MutateAsync(host, "createSession", new { campaignId, title = "Session 1" });
        var id = created.GetProperty("id").GetString()!;
        Assert.Equal("DRAFT", created.GetProperty("status").GetString());
        await MutateAsync(host, "changeSessionPrepTasks", new { id, tasks = new[] { new { text = "Print maps", isDone = false } } });
        var poll = await MutateAsync(host, "openDatePoll", new { id, dates = free });
        var first = poll.GetProperty("proposals")[0].GetProperty("proposalId").GetString()!;

        var voted = await MutateAsync(guest, "voteOnDate", new { id, proposalId = first, vote = "YES" });
        Assert.Equal("YES", voted.GetProperty("proposals")[0].GetProperty("votes")[0].GetProperty("vote").GetString());
        Assert.Equal(JsonValueKind.Null, voted.GetProperty("plan").ValueKind);
        var proposed = await MutateAsync(guest, "proposeDate", new { id, date = "2099-12-05T14:00:00" });
        Assert.Equal("Gus", proposed.GetProperty("proposals")[1].GetProperty("proposedBy").GetProperty("displayName").GetString());

        var fixedSession = await MutateAsync(host, "fixSessionDate", new { id, proposalId = first });
        Assert.Equal(
            ("SCHEDULED", free[0]),
            (fixedSession.GetProperty("status").GetString(), fixedSession.GetProperty("date").GetString()));
        Assert.Equal("Print maps", fixedSession.GetProperty("plan").GetProperty("prepTasks")[0].GetProperty("text").GetString());

        Assert.Equal(["DATE_PROPOSED"], (await NotificationsAsync(host)).Select(Kind));
        var told = await NotificationsAsync(guest);
        Assert.Equal(["DATE_FIXED", "POLL_OPENED"], told.Select(Kind).Order());
        var read = await guest.GraphQLAsync(
            "mutation { markNotificationsRead(input: {}) { notifications { isRead } } }");
        Assert.All(
            read.GetProperty("data").GetProperty("markNotificationsRead").GetProperty("notifications").EnumerateArray(),
            notification => Assert.True(notification.GetProperty("isRead").GetBoolean()));

        var mine = await guest.GraphQLAsync("{ mySessions { title campaign { campaignId } } }");
        Assert.Equal(
            campaignId,
            Assert.Single(mine.GetProperty("data").GetProperty("mySessions").EnumerateArray())
                .GetProperty("campaign").GetProperty("campaignId").GetString());
    }

    [Fact]
    public async Task DeletesAndRestoresASession()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await host.CreateCampaignAsync();
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One", date = "2026-12-04T19:00:00" }))
            .GetProperty("id").GetString()!;

        await host.GraphQLAsync("mutation($id: ID!) { deleteSession(input: { id: $id }) { id } }", new { id });
        var gone = await host.GraphQLAsync("query($id: ID!) { node(id: $id) { id } }", new { id });
        Assert.Equal(JsonValueKind.Null, gone.GetProperty("data").GetProperty("node").ValueKind);

        Assert.Equal("SCHEDULED", (await MutateAsync(host, "restoreSession", new { id })).GetProperty("status").GetString());
    }

    [Fact]
    public async Task RunsASessionThatPlayersDoNotSee()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await factory.CreateCampaignWithBooksAsync(host, BookClient.SampleBook);
        await JoinAsync(host, guest, campaignId);
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One" })).GetProperty("id").GetString()!;
        var sceneId = (await host.GraphQLAsync(
                "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
                new { input = new { campaignId, name = "The bridge", category = "SCENE" } }))
            .GetProperty("data").GetProperty("createArticle").GetProperty("article").GetProperty("id").GetString();
        var encounterId = (await host.GraphQLAsync(
                "mutation($input: CreateEncounterInput!) { createEncounter(input: $input) { encounter { id } } }",
                new { input = new { campaignId, title = "Ambush" } }))
            .GetProperty("data").GetProperty("createEncounter").GetProperty("encounter").GetProperty("id").GetString();
        await host.GraphQLAsync(
            "mutation($input: ChangeEncounterCombatantsInput!) { changeEncounterCombatants(input: $input) { encounter { id } } }",
            new { input = new { id = encounterId, combatants = new[] { new { name = "Toad", entryId = "dnd-2024:monster:cave-toad", side = "ENEMY", quantity = 2 } } } });

        var path = (await MutateAsync(host, "changeSessionPath", new { id, steps = new object[] { new { sceneId }, new { note = "A bribe" } } }))
            .GetProperty("run").GetProperty("path");
        Assert.Equal(
            ("The bridge", "A bribe"), (path[0].GetProperty("sceneName").GetString(), path[1].GetProperty("note").GetString()));
        await MutateAsync(host, "changeSessionNotes", new { id, notes = "The baron lies" });

        var started = Fight(await MutateAsync(host, "startSessionFight", new { id, encounterId }));
        Assert.Equal((0, 2), (started.GetProperty("round").GetInt32(), started.GetProperty("fighters").GetArrayLength()));
        string?[] fighters = [.. started.GetProperty("fighters").EnumerateArray().Select(fighter => fighter.GetProperty("fighterId").GetString())];
        var changed = Fight(await MutateAsync(host, "changeSessionFight", new
        {
            id,
            encounterId,
            round = 1,
            activeFighterId = fighters[0],
            fighters = fighters.Select(fighterId => new
            {
                fighterId, initiative = 14, damage = 3,
                conditions = new[] { new { entryId = "dnd-2024:rule:prone", level = 1 } }, isOut = false,
            }),
        }));
        Assert.Equal((1, fighters[0]), (changed.GetProperty("round").GetInt32(), changed.GetProperty("activeFighterId").GetString()));
        Assert.Equal(3, changed.GetProperty("fighters")[1].GetProperty("damage").GetInt32());
        Assert.NotEqual(
            JsonValueKind.Null, Fight(await MutateAsync(host, "endSessionFight", new { id, encounterId })).GetProperty("endedAt").ValueKind);
        var reopened = await MutateAsync(host, "reopenSessionFight", new { id, encounterId });
        Assert.Equal(JsonValueKind.Null, Fight(reopened).GetProperty("endedAt").ValueKind);
        Assert.Equal("The baron lies", reopened.GetProperty("run").GetProperty("notes").GetString());

        var seen = await guest.GraphQLAsync("query($id: ID!) { node(id: $id) { ... on Session { title run { notes } } } }", new { id });
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("data").GetProperty("node").GetProperty("run").ValueKind);
    }

    [Fact]
    public async Task KeepsLootMarksOfAFightThatPlayersCannotReadOrWrite()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await factory.CreateCampaignWithBooksAsync(host, BookClient.SampleBook);
        await JoinAsync(host, guest, campaignId);
        var characterId = await host.StartCharacterAsync(campaignId);
        await host.FinishCharacterAsync(characterId);
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One" })).GetProperty("id").GetString()!;
        var encounterId = (await host.GraphQLAsync(
                "mutation($input: CreateEncounterInput!) { createEncounter(input: $input) { encounter { id } } }",
                new { input = new { campaignId, title = "Ambush" } }))
            .GetProperty("data").GetProperty("createEncounter").GetProperty("encounter").GetProperty("id").GetString();
        var combatant = new
        {
            name = "Toad", entryId = "dnd-2024:monster:cave-toad", side = "ENEMY", quantity = 3,
            loot = new[] { new { text = "2d6 gold", carriers = 2 } },
        };
        var saved = await host.GraphQLAsync(
            "mutation($input: ChangeEncounterCombatantsInput!) { changeEncounterCombatants(input: $input) { encounter { combatants { loot { text carriers } } } } }",
            new { input = new { id = encounterId, combatants = new[] { combatant } } });
        Assert.Equal(
            2,
            saved.GetProperty("data").GetProperty("changeEncounterCombatants").GetProperty("encounter")
                .GetProperty("combatants")[0].GetProperty("loot")[0].GetProperty("carriers").GetInt32());
        var fighterId = Fight(await MutateAsync(host, "startSessionFight", new { id, encounterId }))
            .GetProperty("fighters")[0].GetProperty("fighterId").GetString();
        var mark = new { fighterId, text = "2d6 gold", number = 1, rolls = new[] { 9 }, isHandedOut = true, characterId };

        var fight = Fight(await MutateAsync(host, "markSessionFightLoot", new { id, encounterId, marks = new[] { mark } }));

        var kept = Assert.Single(fight.GetProperty("lootMarks").EnumerateArray());
        Assert.Equal(
            (fighterId, "2d6 gold", 1, 9, true, characterId),
            (kept.GetProperty("fighterId").GetString(), kept.GetProperty("text").GetString(),
                kept.GetProperty("number").GetInt32(), kept.GetProperty("rolls")[0].GetInt32(),
                kept.GetProperty("isHandedOut").GetBoolean(), kept.GetProperty("characterId").GetString()));
        Assert.Empty(fight.GetProperty("removedFighters").EnumerateArray());

        var seen = await guest.GraphQLAsync(
            "query($id: ID!) { node(id: $id) { ... on Session { run { fights { lootMarks { text } } } } } }", new { id });
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("data").GetProperty("node").GetProperty("run").ValueKind);
        var refused = await guest.GraphQLAsync(
            "mutation($input: MarkSessionFightLootInput!) { markSessionFightLoot(input: $input) { session { id } errors { ... on Error { message } } } }",
            new { input = new { id, encounterId, marks = new[] { mark } } },
            allowErrors: true);
        Assert.Equal("FORBIDDEN", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    [Fact]
    public async Task ChoosesWhoTakesPartInAFight()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = await factory.CreateCampaignWithBooksAsync(host, BookClient.SampleBook);
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One" })).GetProperty("id").GetString()!;
        var npcId = (await host.GraphQLAsync(
                "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
                new { input = new { campaignId, name = "Vex", category = "PERSON" } }))
            .GetProperty("data").GetProperty("createArticle").GetProperty("article").GetProperty("id").GetString();
        var encounterId = (await host.GraphQLAsync(
                "mutation($input: CreateEncounterInput!) { createEncounter(input: $input) { encounter { id } } }",
                new { input = new { campaignId, title = "Ambush" } }))
            .GetProperty("data").GetProperty("createEncounter").GetProperty("encounter").GetProperty("id").GetString();
        var toads = new { name = "Toad", entryId = "dnd-2024:monster:cave-toad", side = "ENEMY", quantity = 2 };
        var combatantId = (await host.GraphQLAsync(
                "mutation($input: ChangeEncounterCombatantsInput!) { changeEncounterCombatants(input: $input) { encounter { combatants { id } } } }",
                new { input = new { id = encounterId, combatants = new[] { toads } } }))
            .GetProperty("data").GetProperty("changeEncounterCombatants").GetProperty("encounter")
            .GetProperty("combatants")[0].GetProperty("id").GetString();

        var started = Fight(await MutateAsync(host, "startSessionFight", new
        {
            id,
            encounterId,
            selection = new
            {
                characters = Array.Empty<object>(),
                combatants = new[] { new { combatantId, quantity = 0 } },
                added = new object[] { new { name = "Vex", npcId, side = "ALLY", quantity = 1 } },
            },
        }));
        var vex = Assert.Single(started.GetProperty("fighters").EnumerateArray());
        Assert.Equal(("Vex", npcId), (vex.GetProperty("name").GetString(), vex.GetProperty("npcId").GetString()));

        var added = Fight(await MutateAsync(
            host, "addSessionFighters", new { id, encounterId, characterIds = Array.Empty<string>(), combatants = new[] { toads } }));
        var fighters = added.GetProperty("fighters").EnumerateArray().ToArray();
        Assert.Equal([null, toads.entryId, toads.entryId], fighters.Select(fighter => fighter.GetProperty("entryId").GetString()));

        object[] states = [.. fighters.Select(fighter => new { fighterId = Id(fighter), damage = 0, conditions = Array.Empty<object>(), isOut = false })];
        var removed = Fight(await MutateAsync(host, "changeSessionFight", new
        {
            id, encounterId, round = 0, fighters = states[..2], removedFighterIds = new[] { Id(fighters[2]) },
        }));
        Assert.Equal(fighters[..2].Select(Id), removed.GetProperty("fighters").EnumerateArray().Select(Id));

        var undone = Fight(await MutateAsync(host, "changeSessionFight", new { id, encounterId, round = 0, fighters = states }));
        Assert.Equal(fighters.Select(Id), undone.GetProperty("fighters").EnumerateArray().Select(Id));

        static string? Id(JsonElement fighter) => fighter.GetProperty("fighterId").GetString();
    }

    [Fact]
    public async Task AddsAnNpcToASceneForOneSession()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = await host.CreateCampaignAsync();
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One" })).GetProperty("id").GetString()!;
        async Task<string> CreateAsync(string name, string category) =>
            (await host.GraphQLAsync(
                    "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
                    new { input = new { campaignId, name, category } }))
                .GetProperty("data").GetProperty("createArticle").GetProperty("article").GetProperty("id").GetString()!;
        var sceneId = await CreateAsync("The bridge", "SCENE");
        var npcId = await CreateAsync("Vex", "PERSON");

        var added = await MutateAsync(host, "setSessionNpc", new { id, sceneId, npcId, isPresent = true });

        var npc = Assert.Single(added.GetProperty("run").GetProperty("npcs").EnumerateArray());
        Assert.Equal(
            (sceneId, npcId, "Vex"),
            (npc.GetProperty("sceneId").GetString(), npc.GetProperty("npcId").GetString(), npc.GetProperty("name").GetString()));
        var removed = await MutateAsync(host, "setSessionNpc", new { id, sceneId, npcId, isPresent = false });
        Assert.Empty(removed.GetProperty("run").GetProperty("npcs").EnumerateArray());
    }

    [Fact]
    public async Task MarksACharacterAsAbsentFromOneSession()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = await host.CreateCampaignAsync();
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One" })).GetProperty("id").GetString()!;
        var characterId = await host.StartCharacterAsync(campaignId);

        var absent = await MutateAsync(host, "setSessionCharacterPresence", new { id, characterId, isPresent = false });

        Assert.Equal(
            characterId, Assert.Single(absent.GetProperty("run").GetProperty("absentCharacterIds").EnumerateArray()).GetString());
        var present = await MutateAsync(host, "setSessionCharacterPresence", new { id, characterId, isPresent = true });
        Assert.Empty(present.GetProperty("run").GetProperty("absentCharacterIds").EnumerateArray());
    }

    private static JsonElement Fight(JsonElement session) => session.GetProperty("run").GetProperty("fights")[0];

    private static string? Kind(JsonElement notification) => notification.GetProperty("kind").GetString();

    private static async Task<JsonElement[]> NotificationsAsync(HttpClient client) =>
    [
        .. (await client.GraphQLAsync("{ myNotifications { id kind date isRead actorName session { sessionId title } } }"))
            .GetProperty("data").GetProperty("myNotifications").EnumerateArray(),
    ];

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) {
              {{mutation}}(input: $input) { session { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input });

        Assert.True(result.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object, result.GetRawText());
        var payload = data.GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());
        return payload.GetProperty("session");
    }

    private static async Task JoinAsync(HttpClient host, HttpClient guest, string campaignId)
    {
        var invited = await host.GraphQLAsync(
            """
            mutation($input: InviteToCampaignInput!) {
              inviteToCampaign(input: $input) { campaign { membership { invitations { token } } } }
            }
            """,
            new { input = new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" } });
        var token = invited.GetProperty("data").GetProperty("inviteToCampaign").GetProperty("campaign")
            .GetProperty("membership").GetProperty("invitations")[0].GetProperty("token").GetString();
        await guest.GraphQLAsync(
            "mutation($token: String!) { acceptInvitation(input: { token: $token }) { invitation { viewerIsMember } } }",
            new { token });
    }
}
