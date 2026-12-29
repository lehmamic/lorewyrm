using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpPermissionTests(SharedApi factory) : IAsyncLifetime
{
    private const string Date = "2026-12-04T19:00";

    private readonly HttpClient _gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
    private readonly HttpClient _stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");

    private Guid _campaignId;
    private Guid _worldId;
    private Guid _releasedNpc;
    private Guid _hiddenNpc;
    private Guid _worldArticle;
    private Guid _hiddenWorldArticle;
    private Guid _readyArticle;
    private Guid _readyWorldArticle;
    private Guid _statblock;
    private Guid _encounter;
    private Guid _releasedScene;
    private Guid _session;
    private Guid _proposal;
    private Guid _ownCharacter;
    private Guid _otherCharacter;

    public async ValueTask InitializeAsync()
    {
        var globalId = await _gameMaster.CreateCampaignAsync();
        _campaignId = BookClient.ToGuid(globalId);
        _worldId = (await _gameMaster.CallToolAsync("get_campaign", new { campaignId = _campaignId }))
            .GetProperty("world").GetProperty("id").GetGuid();
        await factory.JoinAsync(globalId, _player);
        await _gameMaster.CallToolAsync("invite_to_campaign", new { campaignId = _campaignId, name = "Hidden guest" });

        _statblock = await CreateAsync("create_statblock", new { campaignId = _campaignId, name = "Hidden guard" });
        _releasedNpc = await CreateAsync("create_article", new { campaignId = _campaignId, name = "Vex", category = "Person" });
        _hiddenNpc = await CreateAsync("create_article", new { campaignId = _campaignId, name = "Vexing hidden spy", category = "Person" });
        _worldArticle = await CreateAsync("create_article", new { worldId = _worldId, name = "Vex, the old myth", category = "Myth" });
        _hiddenWorldArticle = await CreateAsync("create_article", new { worldId = _worldId, name = "Vex, the hidden truth", category = "Myth" });
        await _gameMaster.CallToolAsync("set_article_status", new { articleId = _worldArticle, status = "Published" });
        _readyArticle = await CreateAsync("create_article", new { campaignId = _campaignId, name = "Vex, hidden but ready", category = "Plot" });
        _readyWorldArticle = await CreateAsync("create_article", new { worldId = _worldId, name = "Vex, hidden ready myth", category = "Myth" });
        await _gameMaster.CallToolAsync("set_article_status", new { articleId = _readyArticle, status = "Ready" });
        await _gameMaster.CallToolAsync("set_article_status", new { articleId = _readyWorldArticle, status = "Ready" });
        await _gameMaster.CallToolAsync("update_article", new
        {
            articleId = _releasedNpc,
            name = "Vex",
            category = "Person",
            status = "Canon",
            npc = new
            {
                appearance = "A scar",
                motivation = "Hidden greed",
                relationships = "Hidden feud",
                rumours = "Hidden ghost",
                secret = "Hidden crown spy",
                statblock = new { statblockId = _statblock },
                loot = new[] { new { text = "Hidden pearls" } },
            },
        });
        await _gameMaster.CallToolAsync("release_article", new { articleId = _releasedNpc });

        _releasedScene = await CreateAsync("create_article", new { campaignId = _campaignId, name = "The pier", category = "Scene" });
        await _gameMaster.CallToolAsync("set_article_npc", new { articleId = _releasedScene, npcId = _releasedNpc });
        await _gameMaster.CallToolAsync("release_article", new { articleId = _releasedScene });

        _encounter = await CreateAsync("create_encounter", new { campaignId = _campaignId, title = "Hidden ambush" });
        _session = await CreateAsync("create_session", new { campaignId = _campaignId, title = "Session 1" });
        await _gameMaster.CallToolAsync(
            "change_session_prep_tasks", new { sessionId = _session, tasks = new[] { new { text = "Print hidden maps", isDone = false } } });
        _proposal = (await _gameMaster.CallToolAsync("open_date_poll", new { sessionId = _session, dates = new[] { Date } }))
            .GetProperty("proposals")[0].GetProperty("id").GetGuid();

        _ownCharacter = BookClient.ToGuid(await _player.StartCharacterAsync(globalId));
        _otherCharacter = BookClient.ToGuid(await _gameMaster.StartCharacterAsync(globalId));
    }

    public ValueTask DisposeAsync()
    {
        _gameMaster.Dispose();
        _player.Dispose();
        _stranger.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task APlayerReadsOnlyPlayerContent()
    {
        var overview = await _player.CallToolAsync("get_campaign_overview", new { campaignId = _campaignId });

        Assert.Equal("Player", overview.GetProperty("campaign").GetProperty("viewerRole").GetString());
        Assert.Equal(new[] { _releasedNpc, _releasedScene }.Order(), Ids(overview.GetProperty("articles")).Order());
        Assert.Equal([_session], Ids(overview.GetProperty("sessions")));
        Assert.Equal([_ownCharacter], Ids(overview.GetProperty("characters")));
        Assert.Empty(Ids(overview.GetProperty("encounters")));
        Assert.Empty(Ids(overview.GetProperty("statblocks")));
        Assert.Empty(Ids(await _player.CallToolAsync("list_encounters", new { campaignId = _campaignId })));
        Assert.Empty(Ids(await _player.CallToolAsync("list_statblocks", new { campaignId = _campaignId })));
        Assert.Empty((await _player.CallToolAsync("list_assigned_npcs", new { articleId = _releasedScene })).EnumerateArray());
        Assert.Equal([_ownCharacter], Ids(await _player.CallToolAsync("list_campaign_characters", new { campaignId = _campaignId })));
        Assert.Equal([_ownCharacter], Ids(await _player.CallToolAsync("list_my_characters", new { })));
        Assert.Equal(
            [_releasedNpc, _worldArticle], Ids(await _player.CallToolAsync("search_content", new { campaignId = _campaignId, query = "vex" })));
        Assert.Equal([_worldArticle], Ids(await _player.CallToolAsync("search_content", new { worldId = _worldId, query = "vex" })));

        var npc = await _player.CallToolAsync("get_article", new { articleId = _releasedNpc });
        Assert.Equal("A scar", npc.GetProperty("npc").GetProperty("appearance").GetString());
        Assert.DoesNotContain(_statblock.ToString(), npc.ToString(), StringComparison.OrdinalIgnoreCase);

        JsonElement[] answers =
        [
            overview,
            npc,
            await _player.CallToolAsync("list_articles", new { campaignId = _campaignId }),
            await _player.CallToolAsync("list_articles", new { worldId = _worldId }),
            await _player.CallToolAsync("search_content", new { worldId = _worldId, query = "hidden" }),
            await _player.CallToolAsync("list_sessions", new { campaignId = _campaignId }),
            await _player.CallToolAsync("get_session", new { sessionId = _session }),
            await _player.CallToolAsync("list_campaign_members", new { campaignId = _campaignId }),
            await _player.CallToolAsync("list_world_members", new { worldId = _worldId }),
            await _player.CallToolAsync("search_content", new { campaignId = _campaignId, query = "hidden" }),
        ];
        Assert.All(answers, answer => Assert.DoesNotContain("hidden", answer.ToString(), StringComparison.OrdinalIgnoreCase));
        Assert.All(answers, answer => Assert.DoesNotContain("@example.com", answer.ToString(), StringComparison.Ordinal));
    }

    [Fact]
    public async Task ASearchSaysThatThereIsMoreAndReachesIt()
    {
        var first = await SearchAsync(new { campaignId = _campaignId, query = "vex", limit = 4 });
        var last = await SearchAsync(new { campaignId = _campaignId, query = "vex", limit = 4, offset = 4 });

        Assert.Equal(2, first.Length);
        Assert.StartsWith("These are 1 to 4 of 6 matches.", first[1], StringComparison.Ordinal);
        var names = Assert.Single(last);
        Assert.Equal(6, first.Take(1).Append(names)
            .SelectMany(text => Ids(JsonDocument.Parse(text).RootElement)).Distinct().Count());
    }

    private async Task<string[]> SearchAsync(object arguments) =>
    [
        .. (await _gameMaster.McpAsync("tools/call", new { name = "search_content", arguments }))
            .GetProperty("content").EnumerateArray().Select(content => content.GetProperty("text").GetString()!),
    ];

    [Fact]
    public async Task AGameMasterReadsEverything()
    {
        var overview = await _gameMaster.CallToolAsync("get_campaign_overview", new { campaignId = _campaignId });

        Assert.Equal(new[] { _releasedNpc, _hiddenNpc, _releasedScene, _readyArticle }.Order(), Ids(overview.GetProperty("articles")).Order());
        Assert.Equal([_encounter], Ids(overview.GetProperty("encounters")));
        Assert.Equal([_statblock], Ids(overview.GetProperty("statblocks")));
        Assert.Equal(new[] { _ownCharacter, _otherCharacter }.Order(), Ids(overview.GetProperty("characters")).Order());
        Assert.Equal(1, overview.GetProperty("sessions")[0].GetProperty("openPrepTasks").GetInt32());

        var found = await _gameMaster.CallToolAsync("search_content", new { campaignId = _campaignId, query = "VÉX" });
        Assert.Equal(
            [
                "Vex", "Vex, hidden but ready", "Vex, hidden ready myth", "Vex, the hidden truth", "Vex, the old myth",
                "Vexing hidden spy",
            ], found.EnumerateArray().Select(target => target.GetProperty("name").GetString()));
        Assert.Contains(
            "Hidden guest",
            (await _gameMaster.CallToolAsync("list_campaign_members", new { campaignId = _campaignId })).GetProperty("invitations").ToString(),
            StringComparison.Ordinal);

        var npc = (await _gameMaster.CallToolAsync("get_article", new { articleId = _releasedNpc })).GetProperty("npc");
        Assert.Equal("Hidden greed", npc.GetProperty("motivation").GetString());
        Assert.Equal("Hidden feud", npc.GetProperty("relationships").GetString());
        Assert.Equal("Hidden ghost", npc.GetProperty("rumours").GetString());
    }

    [Fact]
    public async Task OnlyTheGameMasterSeesWhatHasBeenPlayed()
    {
        var marked = await _gameMaster.CallToolAsync("set_article_played", new { articleId = _releasedScene });
        Assert.True(marked.GetProperty("isPlayed").GetBoolean());
        var overview = await _gameMaster.CallToolAsync("get_campaign_overview", new { campaignId = _campaignId });
        Assert.True(Scene(overview.GetProperty("articles")).GetProperty("isPlayed").GetBoolean());

        JsonElement[] answers =
        [
            await _player.CallToolAsync("get_article", new { articleId = _releasedScene }),
            Scene((await _player.CallToolAsync("get_campaign_overview", new { campaignId = _campaignId })).GetProperty("articles")),
            Scene(await _player.CallToolAsync("list_articles", new { campaignId = _campaignId })),
        ];

        Assert.All(answers, answer => Assert.False(
            answer.TryGetProperty("isPlayed", out var isPlayed) && isPlayed.ValueKind != JsonValueKind.Null, answer.ToString()));
        Assert.All(answers, answer => Assert.False(
            answer.TryGetProperty("playedAt", out var playedAt) && playedAt.ValueKind != JsonValueKind.Null, answer.ToString()));

        JsonElement Scene(JsonElement articles) =>
            articles.EnumerateArray().Single(article => article.GetProperty("id").GetGuid() == _releasedScene);
    }

    [Fact]
    public async Task OnlyAnExplicitStatusPublishesAndOlderClientsStillWork()
    {
        var id = await CreateAsync("create_article", new { campaignId = _campaignId, name = "The heist", category = "Plot" });

        Assert.Equal("Draft", await StatusAsync("update_article", new { articleId = id, name = "The heist", category = "Plot" }));
        Assert.Equal(
            "Draft", await StatusAsync("update_article", new { articleId = id, name = "The heist", category = "Plot", status = "Published" }));
        Assert.Equal("Published", await StatusAsync("release_article", new { articleId = id }));
        Assert.Equal("Published", await StatusAsync("update_article", new { articleId = id, name = "The heist", category = "Plot" }));
        Assert.Equal(
            "Draft", await StatusAsync("update_article", new { articleId = id, name = "The heist", category = "Plot", status = "Canon" }));
        Assert.Equal("Stub", await StatusAsync("set_article_status", new { articleId = id, status = "Stub" }));
        Assert.Equal("Stub", await StatusAsync("release_article", new { articleId = id, isReleased = false }));

        Assert.Equal("Ready", await StatusAsync("set_article_status", new { articleId = id, status = "Ready" }));
        Assert.Equal("Ready", await StatusAsync("update_article", new { articleId = id, name = "The heist", category = "Plot" }));
        Assert.Equal("Ready", await StatusAsync("release_article", new { articleId = id, isReleased = false }));
        Assert.Equal("Published", await StatusAsync("release_article", new { articleId = id }));
        Assert.Equal("Ready", await StatusAsync("release_article", new { articleId = id, isReleased = false }));

        async Task<string?> StatusAsync(string tool, object arguments) =>
            (await _gameMaster.CallToolAsync(tool, arguments)).GetProperty("status").GetString();
    }

    [Fact]
    public async Task APlayerAnswersThePollButPreparesNothing()
    {
        var voted = await _player.CallToolAsync(
            "vote_on_session_date", new { sessionId = _session, proposalId = _proposal, vote = "Yes" });
        Assert.Equal("Yes", voted.GetProperty("proposals")[0].GetProperty("votes")[0].GetProperty("vote").GetString());
        var withdrawn = await _player.CallToolAsync(
            "vote_on_session_date", new { sessionId = _session, proposalId = _proposal, vote = (string?)null });
        Assert.Empty(withdrawn.GetProperty("proposals")[0].GetProperty("votes").EnumerateArray());
        var proposed = await _player.CallToolAsync("propose_session_date", new { sessionId = _session, date = "2026-12-05T14:00:00" });
        Assert.Equal(2, proposed.GetProperty("proposals").GetArrayLength());

        await AssertRefusedAsync(_player, "Not allowed:", [
            ("create_session", new { campaignId = _campaignId, title = "Mine" }),
            ("open_date_poll", new { sessionId = _session, dates = new[] { Date } }),
            ("add_date_proposal", new { sessionId = _session, date = Date }),
            ("fix_session_date", new { sessionId = _session, proposalId = _proposal }),
            ("schedule_session", new { sessionId = _session, date = Date }),
            ("change_session_prep_tasks", new { sessionId = _session, tasks = Array.Empty<object>() }),
            ("change_session_scenes", new { sessionId = _session, expectedSceneIds = Array.Empty<Guid>() }),
            ("invite_to_campaign", new { campaignId = _campaignId, name = "Friend" }),
            ("invite_to_world", new { worldId = _worldId, name = "Friend" }),
            ("create_article", new { worldId = _worldId, name = "Mine", category = "Myth" }),
        ]);
        await AssertRefusedAsync(_player, "Not found:", [
            ("get_article", new { articleId = _hiddenNpc }),
            ("get_article", new { articleId = _hiddenWorldArticle }),
            ("get_article", new { articleId = _readyArticle }),
            ("get_article", new { articleId = _readyWorldArticle }),
            ("set_article_status", new { articleId = _hiddenNpc, status = "Published" }),
            ("set_article_played", new { articleId = _releasedScene, isPlayed = true }),
            ("get_statblock", new { statblockId = _statblock }),
            ("get_character", new { characterId = _otherCharacter }),
            .. EncounterCalls(),
        ]);
        foreach (var (tool, arguments) in RunCalls())
        {
            var (isError, text) = await _player.TryCallToolAsync(tool, arguments);

            Assert.True(isError && (text.Contains("Not found:", StringComparison.Ordinal) || text.Contains("Not allowed:", StringComparison.Ordinal)), $"{tool}: {text}");
        }
    }

    [Fact]
    public async Task LogsFollowTheirAuthorAndTheSession()
    {
        var session = await CreateAsync("create_session", new { campaignId = _campaignId, title = "Logs", date = Date });
        var log = await CreateAsync(
            "add_session_log", new { sessionId = session, kind = "GameMaster", text = "The bridge fell", secret = "The baron did it" });
        Assert.Empty(Ids(await _player.CallToolAsync("list_session_logs", new { sessionId = session })));

        var diary = (await _player.CallToolAsync(
            "add_session_log", new { sessionId = session, kind = "Diary", text = "Dear diary", characterId = _ownCharacter })).GetProperty("id").GetGuid();
        Assert.Equal([log], Ids(await _gameMaster.CallToolAsync("list_session_logs", new { sessionId = session })));
        await AssertRefusedAsync(_gameMaster, "Not found:", [
            ("update_session_log", new { logId = diary, text = "Mine" }),
            ("release_session_log", new { logId = diary }),
            ("delete_session_log", new { logId = diary }),
        ]);
        await AssertRefusedAsync(_player, "Not found:", [
            ("update_session_log", new { logId = log, text = "Mine" }),
            ("release_session_log_secret", new { logId = log }),
        ]);
        await AssertRefusedAsync(_player, "Not allowed:", [("add_session_log", new { sessionId = session, kind = "GameMaster", text = "Mine" })]);
        await AssertRefusedAsync(_stranger, "Not found:", [
            ("list_session_logs", new { sessionId = session }),
            ("add_session_log", new { sessionId = session, kind = "Notes", text = "Mine" }),
            ("restore_session_log", new { logId = log }),
        ]);

        var changed = await _gameMaster.CallToolAsync("update_session_log", new { logId = log, text = "The old bridge fell" });
        Assert.Equal("The baron did it", changed.GetProperty("secret").GetString());
        Assert.True((await _gameMaster.CallToolAsync("release_session_log_secret", new { logId = log })).GetProperty("isSecretReleased").GetBoolean());
        await _player.CallToolAsync("release_session_log", new { logId = diary });
        Assert.Equal([log, diary], Ids(await _gameMaster.CallToolAsync("list_session_logs", new { sessionId = session })));
        await _player.CallToolAsync("delete_session_log", new { logId = diary });
        Assert.Equal([log], Ids(await _gameMaster.CallToolAsync("list_session_logs", new { sessionId = session })));
        await _player.CallToolAsync("restore_session_log", new { logId = diary });
        Assert.Equal([diary], Ids(await _player.CallToolAsync("list_session_logs", new { sessionId = session })));
    }

    [Fact]
    public async Task AStrangerFindsNothing() =>
        await AssertRefusedAsync(_stranger, "Not found:", [
            ("get_campaign", new { campaignId = _campaignId }),
            ("get_campaign_overview", new { campaignId = _campaignId }),
            ("list_articles", new { campaignId = _campaignId }),
            ("list_campaign_characters", new { campaignId = _campaignId }),
            ("list_campaign_members", new { campaignId = _campaignId }),
            ("list_encounters", new { campaignId = _campaignId }),
            ("list_free_session_dates", new { campaignId = _campaignId, after = Date }),
            ("list_scene_transitions", new { campaignId = _campaignId }),
            ("list_sessions", new { campaignId = _campaignId }),
            ("list_statblocks", new { campaignId = _campaignId }),
            ("list_world_members", new { worldId = _worldId }),
            ("search_content", new { campaignId = _campaignId, query = "vex" }),
            ("search_content", new { worldId = _worldId, query = "vex" }),
            ("get_article", new { articleId = _releasedNpc }),
            ("get_character", new { characterId = _ownCharacter }),
            ("get_session", new { sessionId = _session }),
            ("get_statblock", new { statblockId = _statblock }),
            ("create_article", new { campaignId = _campaignId, name = "Mine", category = "Person" }),
            ("create_session", new { campaignId = _campaignId, title = "Mine" }),
            ("vote_on_session_date", new { sessionId = _session, proposalId = _proposal, vote = "No" }),
            ("propose_session_date", new { sessionId = _session, date = Date }),
            ("create_statblock", new { campaignId = _campaignId, name = "Mine" }),
            ("invite_to_campaign", new { campaignId = _campaignId, name = "Friend" }),
            ("invite_to_world", new { worldId = _worldId, name = "Friend" }),
            .. EncounterCalls(),
        ]);

    private (string Tool, object Arguments)[] RunCalls() =>
    [
        ("set_article_npc", new { articleId = _releasedScene, npcId = _releasedNpc, isAssigned = false }),
        ("set_session_npc", new { sessionId = _session, sceneId = _releasedScene, npcId = _releasedNpc }),
        ("set_session_character_presence", new { sessionId = _session, characterId = _ownCharacter, isPresent = false }),
    ];

    private (string Tool, object Arguments)[] EncounterCalls() =>
    [
        ("get_encounter", new { encounterId = _encounter }),
        ("rate_saved_encounters", new { encounterIds = new[] { _encounter } }),
        ("create_encounter", new { campaignId = _campaignId, title = "Mine" }),
        ("change_encounter_combatants", new { encounterId = _encounter, combatants = Array.Empty<object>() }),
        ("change_encounter_participants", new { encounterId = _encounter }),
        ("link_encounter_to_scene", new { encounterId = _encounter, sceneId = (Guid?)null }),
        ("link_encounter_to_session", new { encounterId = _encounter, sessionId = (Guid?)null }),
        ("set_encounter_played", new { encounterId = _encounter, isPlayed = true }),
        ("rename_encounter", new { encounterId = _encounter, title = "Mine" }),
        ("delete_encounter", new { encounterId = _encounter }),
    ];

    private static async Task AssertRefusedAsync(HttpClient client, string reason, (string Tool, object Arguments)[] calls)
    {
        foreach (var (tool, arguments) in calls)
        {
            var (isError, text) = await client.TryCallToolAsync(tool, arguments);

            Assert.True(isError && text.Contains(reason, StringComparison.Ordinal), $"{tool}: {text}");
        }
    }

    private async Task<Guid> CreateAsync(string tool, object arguments) =>
        (await _gameMaster.CallToolAsync(tool, arguments)).GetProperty("id").GetGuid();

    private static Guid[] Ids(JsonElement items) => [.. items.EnumerateArray().Select(item => item.GetProperty("id").GetGuid())];
}
