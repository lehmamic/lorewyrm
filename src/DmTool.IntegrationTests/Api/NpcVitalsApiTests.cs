using System.Text.Json;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Api;

public sealed class NpcVitalsApiTests : IDisposable
{
    private const string MossWarden = "mausritter:creature:moss-warden";

    private const string NpcFields =
        "id npc { statblock { entryId choices { choice options } } "
        + "vitals { maximumHitPoints damage temporaryHitPoints conditions { entryId level } } }";

    private const string FightFields = $"session {{ {RunFields} }}";

    private const string RunFields =
        "run { fights { fighters { fighterId name maximumHitPoints statblockMaximumHitPoints initiativeBonus damage temporaryHitPoints "
        + "conditions { entryId level } npc { id npc { vitals { damage } } } } } }";

    private readonly DirectoryInfo _bundles = Directory.CreateTempSubdirectory("rule-plugins-");

    public void Dispose() => _bundles.Delete(recursive: true);

    [Fact]
    public async Task ChoicesAndVitalsOfAnNpcAreTheSameInAFight()
    {
        CopyMausritter();
        await using var factory = new ApiFactory { PackPath = string.Empty, BundlePath = _bundles.FullName };
        await factory.InitializeAsync();
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await CreateCampaignAsync(gameMaster);
        await JoinAsync(gameMaster, player, campaignId);
        var vex = await CreateAsync(gameMaster, "createArticle", "article", new { campaignId, name = "Vex", category = "PERSON" });

        var chosen = await MutateAsync(gameMaster, "setNpcStatblock", $"article {{ {NpcFields} }}", new
        {
            id = vex,
            statblock = new
            {
                entryId = MossWarden,
                choices = new[]
                {
                    new { choice = "knack", options = new[] { "stout-heart" } },
                    new { choice = "temper", options = new[] { "trained" } },
                    new { choice = "drill", options = new[] { "shield-drill" } },
                },
            },
        });
        Assert.Equal(
            ["knack", "temper", "drill"],
            chosen.GetProperty("article").GetProperty("npc").GetProperty("statblock").GetProperty("choices")
                .EnumerateArray().Select(choice => choice.GetProperty("choice").GetString()));
        var refused = await player.GraphQLAsync(
            "mutation($input: ChangeNpcVitalsInput!) { changeNpcVitals(input: $input) { article { id } } }",
            new { input = new { id = vex, damage = 1, temporaryHitPoints = 0, conditions = Array.Empty<object>() } },
            allowErrors: true);
        Assert.True(refused.TryGetProperty("errors", out _), refused.ToString());

        var sessionId = await CreateAsync(gameMaster, "createSession", "session", new { campaignId, title = "Session 1" });
        var encounterId = await CreateAsync(gameMaster, "createEncounter", "encounter", new { campaignId, title = "Ambush" });
        await MutateAsync(gameMaster, "changeEncounterCombatants", "encounter { id }", new
        {
            id = encounterId,
            combatants = new object[]
            {
                new { name = "Vex", npcId = vex, side = "ENEMY", quantity = 1 },
                new { name = "Warden", entryId = MossWarden, side = "ENEMY", quantity = 3 },
            },
        });
        await ChangeVitalsAsync(gameMaster, vex, damage: 2);
        var started = Fighters(await MutateAsync(gameMaster, "startSessionFight", FightFields, new { id = sessionId, encounterId }));
        var npc = Assert.Single(started, fighter => fighter.GetProperty("name").GetString() == "Vex");
        Assert.Equal((7, 2), Vitals(npc));
        Assert.Equal(2, npc.GetProperty("npc").GetProperty("npc").GetProperty("vitals").GetProperty("damage").GetInt32());
        var wardens = started.Where(fighter => fighter.GetProperty("name").GetString() == "Warden").ToArray();
        Assert.All(wardens, warden => Assert.Equal((5, 0), Vitals(warden)));

        // An older client saves values with the fight.
        var sent = started.Select(fighter => new
        {
            fighterId = fighter.GetProperty("fighterId").GetString(),
            maximumHitPoints = fighter.GetProperty("maximumHitPoints").GetInt32(),
            damage = 3,
            conditions = Array.Empty<object>(),
            isOut = false,
        });
        var saved = Fighters(await MutateAsync(gameMaster, "changeSessionFight", FightFields, new
        {
            id = sessionId,
            encounterId,
            round = 0,
            fighters = sent,
        }));
        Assert.All(saved, fighter => Assert.Equal(3, fighter.GetProperty("damage").GetInt32()));
        var article = await ReadAsync(gameMaster, vex);
        Assert.Equal(3, article.GetProperty("npc").GetProperty("vitals").GetProperty("damage").GetInt32());
        Assert.Equal(JsonValueKind.Null, article.GetProperty("npc").GetProperty("vitals").GetProperty("maximumHitPoints").ValueKind);

        await ChangeVitalsAsync(gameMaster, vex, damage: 5);
        var next = Fighters(await MutateAsync(gameMaster, "changeSessionFight", FightFields, new
        {
            id = sessionId,
            encounterId,
            round = 0,
            fighters = saved.Select(fighter => new
            {
                fighterId = fighter.GetProperty("fighterId").GetString(),
                damage = fighter.GetProperty("name").GetString() == "Vex" ? (int?)null : 3,
                maximumHitPoints = fighter.GetProperty("maximumHitPoints").GetInt32(),
                conditions = fighter.GetProperty("name").GetString() == "Vex" ? null : Array.Empty<object>(),
                isOut = false,
            }),
        }));
        Assert.Equal(
            [3, 3, 3, 5],
            next.Select(fighter => fighter.GetProperty("damage").GetInt32()).Order());

        // Another pick changes the running fight, and its end keeps the values it had.
        await ChangeVitalsAsync(gameMaster, vex, damage: 5, maximumHitPoints: 9);
        await MutateAsync(gameMaster, "setNpcStatblock", "article { id }", new
        {
            id = vex,
            statblock = new
            {
                entryId = MossWarden,
                choices = new[] { new { choice = "gone", options = new[] { "stout-heart" } } },
                dropsUnofferedChoices = true,
            },
        });
        await MutateAsync(gameMaster, "endSessionFight", FightFields, new { id = sessionId, encounterId });
        await ChangeVitalsAsync(gameMaster, vex, damage: 0);
        var ended = await gameMaster.GraphQLAsync(
            $"query($id: ID!) {{ session: node(id: $id) {{ ... on Session {{ {RunFields} }} }} }}", new { id = sessionId });
        var kept = Fighters(ended.GetProperty("data")).Single(fighter => fighter.GetProperty("name").GetString() == "Vex");
        Assert.Equal((9, 5), Vitals(kept));
        Assert.Equal(5, kept.GetProperty("statblockMaximumHitPoints").GetInt32());

        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });
        var seen = (await ReadAsync(player, vex)).GetProperty("npc");
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("statblock").ValueKind);
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("vitals").ValueKind);
    }

    private void CopyMausritter()
    {
        var fixture = Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "mausritter", "dist");
        foreach (var file in Directory.GetFiles(fixture, "*", SearchOption.AllDirectories))
        {
            var copy = Path.Combine(_bundles.FullName, "mausritter", Path.GetRelativePath(fixture, file));
            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(file, copy);
        }
    }

    private static (int, int) Vitals(JsonElement fighter) =>
        (fighter.GetProperty("maximumHitPoints").GetInt32(), fighter.GetProperty("damage").GetInt32());

    private static JsonElement[] Fighters(JsonElement payload) =>
        [.. payload.GetProperty("session").GetProperty("run").GetProperty("fights")[0].GetProperty("fighters").EnumerateArray()];

    private static async Task<string> CreateCampaignAsync(HttpClient client)
    {
        var result = await MutateAsync(client, "createCampaign", "campaign { id }", new
        {
            newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
            kind = "CAMPAIGN",
            name = "The Old Roots",
            ruleSystemId = "mausritter",
            startLevel = 1,
            party = new { plannedPlayers = Array.Empty<string>() },
            rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
            appearance = new { color = "AMBER" },
        });

        return result.GetProperty("campaign").GetProperty("id").GetString()!;
    }

    private static async Task JoinAsync(HttpClient gameMaster, HttpClient player, string campaignId)
    {
        var invited = await MutateAsync(
            gameMaster,
            "inviteToCampaign",
            "campaign { membership { invitations { token } } }",
            new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" });
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();
        await MutateAsync(player, "acceptInvitation", "invitation { campaignId }", new { token });
    }

    private static Task<JsonElement> ChangeVitalsAsync(HttpClient client, string id, int damage, int? maximumHitPoints = null) =>
        MutateAsync(client, "changeNpcVitals", "article { id }", new
        {
            id,
            maximumHitPoints,
            damage,
            temporaryHitPoints = 0,
            conditions = Array.Empty<object>(),
        });

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync($"query($id: ID!) {{ node(id: $id) {{ ... on Article {{ {NpcFields} }} }} }}", new { id }))
        .GetProperty("data").GetProperty("node");

    private static async Task<string> CreateAsync(HttpClient client, string mutation, string field, object input) =>
        (await MutateAsync(client, mutation, $"{field} {{ id }}", input)).GetProperty(field).GetProperty("id").GetString()!;

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string fields, object input)
    {
        var type = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await client.GraphQLAsync(
            $"mutation($input: {type}!) {{ {mutation}(input: $input) {{ {fields} }} }}", new { input });

        return result.GetProperty("data").GetProperty(mutation);
    }
}
