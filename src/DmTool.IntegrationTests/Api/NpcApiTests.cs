using System.Text.Json;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public sealed class NpcApiTests(SharedApi factory)
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private const string NpcFields =
        "id name isReleased sourceKey parentId content viewerCanEdit references { field target { name } } "
        + "npc { appearance background motivation relationships rumours secret statblock { entryId statblockId statblock { name } } loot { entryId text } }";

    [Fact]
    public async Task PlayersReadAPublishedNpcWithoutItsSecrets()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await factory.CreateCampaignWithBooksAsync(gameMaster, BookClient.SampleBook);
        await JoinAsync(gameMaster, player, campaignId);
        var plot = await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden plot", category = "PLOT" });
        var faction = await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden guild", category = "ORGANISATION" });
        var vex = await CreateArticleAsync(
            gameMaster, new { campaignId, name = "Vex", category = "PERSON", parentId = plot, sourceKey = "npc:vex" });

        var saved = await MutateAsync(gameMaster, "updateArticle", $"article {{ {NpcFields} }}", new
        {
            id = vex,
            name = "Vex",
            category = "PERSON",
            status = "CANON",
            content = "A captain.",
            parentId = plot,
            references = new[] { new { field = "faction", targetId = faction } },
            npc = new
            {
                appearance = "A scar",
                background = "Navy",
                motivation = "Hidden greed",
                relationships = "Hidden feud with Mira",
                rumours = "Hidden ghost",
                secret = "Hidden crown spy",
                statblock = new { entryId = CaveToad },
                loot = new object[] { new { entryId = CaveToad }, new { text = "2W6 hidden pearls" } },
            },
        });
        var npc = saved.GetProperty("article").GetProperty("npc");
        Assert.Equal("Hidden greed", npc.GetProperty("motivation").GetString());
        Assert.Equal("Hidden feud with Mira", npc.GetProperty("relationships").GetString());
        Assert.Equal("Hidden ghost", npc.GetProperty("rumours").GetString());
        Assert.Equal("Hidden crown spy", npc.GetProperty("secret").GetString());
        Assert.Equal(CaveToad, npc.GetProperty("statblock").GetProperty("entryId").GetString());
        Assert.Equal(2, npc.GetProperty("loot").GetArrayLength());

        Assert.Equal(JsonValueKind.Null, (await ReadAsync(player, vex)).ValueKind);
        Assert.Empty((await ListAsync(player, campaignId)).EnumerateArray());

        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });

        var seen = await ReadAsync(player, vex);
        Assert.Equal("A scar", seen.GetProperty("npc").GetProperty("appearance").GetString());
        Assert.Equal("Navy", seen.GetProperty("npc").GetProperty("background").GetString());
        Assert.False(seen.GetProperty("viewerCanEdit").GetBoolean());
        foreach (var secret in new[] { "motivation", "relationships", "rumours", "secret", "statblock", "loot" })
        {
            Assert.Equal(JsonValueKind.Null, seen.GetProperty("npc").GetProperty(secret).ValueKind);
        }

        Assert.Equal(JsonValueKind.Null, seen.GetProperty("parentId").ValueKind);
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("sourceKey").ValueKind);
        Assert.DoesNotContain("hidden", seen.ToString(), StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(CaveToad, seen.ToString(), StringComparison.Ordinal);
        var listed = Assert.Single((await ListAsync(player, campaignId)).EnumerateArray());
        Assert.Equal("Vex", listed.GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, listed.GetProperty("parentId").ValueKind);

        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = false });
        Assert.Equal(JsonValueKind.Null, (await ReadAsync(player, vex)).ValueKind);
    }

    [Theory]
    [InlineData("PLAYER", false)]
    [InlineData("GAME_MASTER", true)]
    public async Task InheritedMembersOfTheWorldSeeSecretsOnlyAsGameMastersOfTheCampaign(string role, bool seesSecrets)
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await host.CreateCampaignAsync();
        await JoinAsync(host, guest, campaignId, role);
        var vex = await CreateArticleAsync(host, new { campaignId, name = "Vex", category = "PERSON" });
        await MutateAsync(host, "updateArticle", "article { id }", new
        {
            id = vex,
            name = "Vex",
            category = "PERSON",
            status = "CANON",
            references = Array.Empty<object>(),
            npc = new { motivation = "Greed", secret = "Crown spy", loot = new object[] { new { text = "2W6 pearls" } } },
        });
        await MutateAsync(host, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });

        var worlds = await guest.GraphQLAsync("{ myWorlds { viewerRole } }");
        Assert.Equal("READER", worlds.GetProperty("data").GetProperty("myWorlds")[0].GetProperty("viewerRole").GetString());
        var npc = (await ReadAsync(guest, vex)).GetProperty("npc");
        Assert.Equal(seesSecrets ? "Greed" : null, npc.GetProperty("motivation").GetString());
        Assert.Equal(seesSecrets ? "Crown spy" : null, npc.GetProperty("secret").GetString());
        Assert.Equal(seesSecrets ? JsonValueKind.Array : JsonValueKind.Null, npc.GetProperty("loot").ValueKind);
    }

    [Fact]
    public async Task OnlyGameMastersSeeTheCharacterOfAnNpc()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await gameMaster.CreateCampaignAsync();
        await JoinAsync(gameMaster, player, campaignId);
        var vex = await CreateArticleAsync(gameMaster, new { campaignId, name = "Vex", category = "PERSON" });

        var started = await MutateAsync(
            gameMaster, "startNpcCharacter", "character { id name npcArticleId }", new { articleId = vex });
        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });

        var id = started.GetProperty("character").GetProperty("id").GetString()!;
        Assert.Equal(vex, started.GetProperty("character").GetProperty("npcArticleId").GetString());
        const string query =
            "query($id: ID!, $character: ID!) { article: node(id: $id) { ... on Article { npc { statblock { character { id name } } } } } character(id: $character) { id } }";
        var seen = (await gameMaster.GraphQLAsync(query, new { id = vex, character = id })).GetProperty("data");
        Assert.Equal(
            id,
            seen.GetProperty("article").GetProperty("npc").GetProperty("statblock").GetProperty("character").GetProperty("id").GetString());
        var hidden = (await player.GraphQLAsync(query, new { id = vex, character = id })).GetProperty("data");
        Assert.Equal(JsonValueKind.Null, hidden.GetProperty("article").GetProperty("npc").GetProperty("statblock").ValueKind);
        Assert.Equal(JsonValueKind.Null, hidden.GetProperty("character").ValueKind);
    }

    [Fact]
    public async Task ADeletedStatblockStaysAsAnIdWithoutAnObject()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();
        var created = await MutateAsync(
            client, "createStatblock", "statblock { id }", new { campaignId, name = "Guard", data = "{}" });
        var statblockId = created.GetProperty("statblock").GetProperty("id").GetString();
        var vex = await CreateArticleAsync(client, new { campaignId, name = "Vex", category = "PERSON" });
        await MutateAsync(client, "updateArticle", "article { id }", new
        {
            id = vex,
            name = "Vex",
            category = "PERSON",
            status = "DRAFT",
            references = Array.Empty<object>(),
            npc = new { statblock = new { statblockId }, loot = Array.Empty<object>() },
        });
        Assert.Equal("Guard", Statblock(await ReadAsync(client, vex)).GetProperty("statblock").GetProperty("name").GetString());

        await MutateAsync(client, "deleteStatblock", "id", new { id = statblockId });

        var statblock = Statblock(await ReadAsync(client, vex));
        Assert.Equal(statblockId, statblock.GetProperty("statblockId").GetString());
        Assert.Equal(JsonValueKind.Null, statblock.GetProperty("statblock").ValueKind);
    }

    [Fact]
    public async Task TheNpcAreaKeepsHiddenNamesAndAppearancesFromPlayers()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await gameMaster.CreateCampaignAsync();
        await JoinAsync(gameMaster, player, campaignId);
        var faction = await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden guild", category = "ORGANISATION" });
        var vex = await CreateArticleAsync(gameMaster, new { campaignId, name = "Captain Vex", category = "PERSON" });
        await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden abel", category = "PERSON" });
        var scene = await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden pier", category = "SCENE" });
        await UpdateAsync(gameMaster, vex, "Captain Vex", "PERSON", null, [new { field = "faction", targetId = faction }]);
        await UpdateAsync(gameMaster, scene, "Hidden pier", "SCENE", $"A [friend](ref:article:{Uri.EscapeDataString(vex)}).", []);
        var created = await MutateAsync(
            gameMaster, "createStatblock", "statblock { id }", new { campaignId, name = "Guard", data = "{}" });
        var statblockId = created.GetProperty("statblock").GetProperty("id").GetString();
        var assigned = await MutateAsync(
            gameMaster,
            "setNpcStatblock",
            "article { npc { statblock { statblockId statblock { npcs { name } } } } }",
            new { id = vex, statblock = new { statblockId } });
        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });
        Assert.Equal(
            "Captain Vex",
            Statblock(assigned.GetProperty("article")).GetProperty("statblock").GetProperty("npcs")[0].GetProperty("name").GetString());

        const string query =
            "query($campaign: ID!, $npc: ID!) { campaign(id: $campaign) { npcs { name faction affiliation isReleased } } "
            + "node(id: $npc) { ... on Article { appearsIn { articles { name } encounters { title } } } } }";
        var variables = new { campaign = campaignId, npc = vex };
        var known = (await gameMaster.GraphQLAsync(query, variables)).GetProperty("data");
        Assert.Equal(2, known.GetProperty("campaign").GetProperty("npcs").GetArrayLength());
        Assert.Equal(
            "Hidden pier",
            known.GetProperty("node").GetProperty("appearsIn").GetProperty("articles")[0].GetProperty("name").GetString());

        var seen = (await player.GraphQLAsync(query, variables)).GetProperty("data");
        var npc = Assert.Single(seen.GetProperty("campaign").GetProperty("npcs").EnumerateArray());
        Assert.Equal("Captain Vex", npc.GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("node").GetProperty("appearsIn").ValueKind);
        Assert.DoesNotContain("hidden", seen.ToString(), StringComparison.OrdinalIgnoreCase);

        var refused = await player.GraphQLAsync(
            "mutation($input: SetNpcStatblockInput!) { setNpcStatblock(input: $input) { article { id } } }",
            new { input = new { id = vex, statblock = (object?)null } },
            allowErrors: true);
        Assert.True(refused.TryGetProperty("errors", out _), refused.ToString());
    }

    [Fact]
    public async Task NpcsOfAPublishedSceneStayHiddenFromPlayers()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await gameMaster.CreateCampaignAsync();
        await JoinAsync(gameMaster, player, campaignId);
        var plot = await CreateArticleAsync(gameMaster, new { campaignId, name = "The saga", category = "PLOT" });
        var scene = await CreateArticleAsync(
            gameMaster, new { campaignId, name = "The pier", category = "SCENE", parentId = plot });
        var vex = await CreateArticleAsync(gameMaster, new { campaignId, name = "Vex", category = "PERSON" });
        var abel = await CreateArticleAsync(gameMaster, new { campaignId, name = "Abel", category = "PERSON" });
        const string assign = "article { assignedNpcs { name sourceName } }";

        await MutateAsync(gameMaster, "setArticleNpc", assign, new { id = plot, npcId = abel, isAssigned = true });
        await MutateAsync(gameMaster, "setArticleNpc", assign, new { id = scene, npcId = vex, isAssigned = true });
        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = plot, isReleased = true });
        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = scene, isReleased = true });
        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });

        const string query =
            "query($plot: ID!, $scene: ID!, $npc: ID!) { scene: node(id: $scene) { ... on Article { assignedNpcs { npcId name sourceId sourceName } } } "
            + "plot: node(id: $plot) { ... on Article { assignedNpcs { npcId name sourceId sourceName } } } "
            + "npc: node(id: $npc) { ... on Article { appearsIn { assignedArticleIds } } } }";
        var variables = new { plot, scene, npc = vex };
        var seen = (await gameMaster.GraphQLAsync(query, variables)).GetProperty("data");
        Assert.Equal(
            [(abel, "Abel", plot, "The saga"), (vex, "Vex", scene, "The pier")], Assigned(seen.GetProperty("scene")));
        Assert.Equal(
            [(abel, "Abel", plot, "The saga"), (vex, "Vex", scene, "The pier")], Assigned(seen.GetProperty("plot")));
        Assert.Equal(
            scene,
            Assert.Single(seen.GetProperty("npc").GetProperty("appearsIn").GetProperty("assignedArticleIds").EnumerateArray())
                .GetString());

        var hidden = (await player.GraphQLAsync(query, variables)).GetProperty("data");
        Assert.Empty(Assigned(hidden.GetProperty("scene")));
        Assert.Empty(Assigned(hidden.GetProperty("plot")));
        Assert.Equal(JsonValueKind.Null, hidden.GetProperty("npc").GetProperty("appearsIn").ValueKind);
        var refused = await player.GraphQLAsync(
            "mutation($input: SetArticleNpcInput!) { setArticleNpc(input: $input) { article { id } } }",
            new { input = new { id = scene, npcId = vex, isAssigned = false } },
            allowErrors: true);
        Assert.True(refused.TryGetProperty("errors", out _), refused.ToString());

        static IEnumerable<(string Id, string Name, string SourceId, string SourceName)> Assigned(JsonElement article) =>
            article.GetProperty("assignedNpcs").EnumerateArray().Select(npc => (
                npc.GetProperty("npcId").GetString()!,
                npc.GetProperty("name").GetString()!,
                npc.GetProperty("sourceId").GetString()!,
                npc.GetProperty("sourceName").GetString()!));
    }

    [Fact]
    public async Task NpcsAssignedAtTheSameTimeAreAllKept()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = await client.CreateCampaignAsync();
        var scene = await CreateArticleAsync(client, new { campaignId, name = "The pier", category = "SCENE" });
        var npcs = new List<string>();

        foreach (var name in new[] { "Abel", "Bo", "Cleo", "Dara" })
        {
            npcs.Add(await CreateArticleAsync(client, new { campaignId, name, category = "PERSON" }));
        }

        await Task.WhenAll(npcs.Select(npcId => MutateAsync(
            client, "setArticleNpc", "article { id }", new { id = scene, npcId, isAssigned = true })));

        var read = await client.GraphQLAsync(
            "query($id: ID!) { node(id: $id) { ... on Article { assignedNpcs { name } } } }", new { id = scene });
        Assert.Equal(4, read.GetProperty("data").GetProperty("node").GetProperty("assignedNpcs").GetArrayLength());
    }

    [Fact]
    public async Task AClientThatKnowsOnlyTheFormerFieldNamesLosesNothing()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = await client.CreateCampaignAsync();
        var guild = await CreateArticleAsync(client, new { campaignId, name = "Guild", category = "ORGANISATION" });
        var town = await CreateArticleAsync(client, new { campaignId, name = "Port", category = "SETTLEMENT" });
        var captain = await CreateArticleAsync(client, new { campaignId, name = "Captain", category = "PROFESSION" });
        var vex = await CreateArticleAsync(client, new { campaignId, name = "Vex", category = "PERSON" });
        await MutateAsync(client, "updateArticle", "article { id }", new
        {
            id = vex, name = "Vex", category = "PERSON", status = "DRAFT", role = "Smuggler",
            references = new[] { new { field = "faction", targetId = guild }, new { field = "location", targetId = town } },
        });

        var known = await FormerReferencesAsync(client, vex);
        Assert.Equal([("affiliation", guild), ("residence", town)], known);

        await UpdateAsync(client, vex, "Vex", "PERSON", null, Input(known));
        Assert.Equal(("Smuggler", "Guild", "Port", "Guild", "Port"), await SummaryAsync(client, campaignId));

        await UpdateAsync(client, vex, "Vex", "PERSON", null, Input([("residence", town), ("role", captain)]));
        Assert.Equal(("Captain", null, "Port", null, "Port"), await SummaryAsync(client, campaignId));
    }

    [Fact]
    public async Task ARoleOfAHiddenArticleStaysHiddenFromPlayersUntilItIsSavedAsText()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await gameMaster.CreateCampaignAsync();
        await JoinAsync(gameMaster, player, campaignId);
        var name = $"Vex {Guid.NewGuid()}";
        var captain = await CreateArticleAsync(gameMaster, new { campaignId, name = "Captain", category = "PROFESSION" });
        var vex = await CreateArticleAsync(gameMaster, new { campaignId, name, category = "PERSON" });
        await UpdateAsync(gameMaster, vex, name, "PERSON", null, Input([("role", captain)]));
        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });
        await factory.Database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateOneAsync(
            article => article.Name == name,
            Builders<ArticleDocument>.Update.Unset(article => article.Role),
            cancellationToken: TestContext.Current.CancellationToken);

        await AssertRolesAsync("Captain", null);

        await new ArticleFieldMigration().MigrateAsync(factory.Database, TestContext.Current.CancellationToken);
        await AssertRolesAsync("Captain", null);

        await UpdateAsync(gameMaster, vex, name, "PERSON", "Saved without a role.", []);
        await AssertRolesAsync("Captain", null);

        await MutateAsync(gameMaster, "updateArticle", "article { id }", new
        {
            id = vex, name, category = "PERSON", role = "Captain", references = Array.Empty<object>(),
        });
        await AssertRolesAsync("Captain", "Captain");

        async Task AssertRolesAsync(string? forGameMaster, string? forPlayer)
        {
            Assert.Equal((forGameMaster, forGameMaster), await RolesAsync(gameMaster, campaignId, vex));
            Assert.Equal((forPlayer, forPlayer), await RolesAsync(player, campaignId, vex));
        }
    }

    private static async Task<(string? Listed, string? Read)> RolesAsync(HttpClient client, string campaignId, string id)
    {
        var data = (await client.GraphQLAsync(
            "query($campaign: ID!, $id: ID!) { campaign(id: $campaign) { npcs { role } } node(id: $id) { ... on Article { role } } }",
            new { campaign = campaignId, id })).GetProperty("data");

        return (
            Assert.Single(data.GetProperty("campaign").GetProperty("npcs").EnumerateArray()).GetProperty("role").GetString(),
            data.GetProperty("node").GetProperty("role").GetString());
    }

    private static object[] Input(IEnumerable<(string Field, string Target)> references) =>
        [.. references.Select(reference => new { field = reference.Field, targetId = reference.Target })];

    private static async Task<IReadOnlyList<(string Field, string Target)>> FormerReferencesAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { node(id: $id) { ... on Article { references { field target { articleId } } } } }", new { id });

        return
        [
            .. result.GetProperty("data").GetProperty("node").GetProperty("references").EnumerateArray()
                .Select(reference => (
                    Field: reference.GetProperty("field").GetString()!,
                    Target: reference.GetProperty("target").GetProperty("articleId").GetString()!))
                .Where(reference => reference.Field is "role" or "affiliation" or "residence"),
        ];
    }

    private static async Task<(string? Role, string? Faction, string? Location, string? Affiliation, string? Residence)>
        SummaryAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { npcs { role faction location affiliation residence } } }", new { id });
        var npc = Assert.Single(
            result.GetProperty("data").GetProperty("campaign").GetProperty("npcs").EnumerateArray());
        string? Text(string field) => npc.GetProperty(field).GetString();

        return (Text("role"), Text("faction"), Text("location"), Text("affiliation"), Text("residence"));
    }

    private static async Task UpdateAsync(
        HttpClient client, string id, string name, string category, string? content, object[] references) =>
        await MutateAsync(
            client, "updateArticle", "article { id }", new { id, name, category, content, references });

    private static JsonElement Statblock(JsonElement article) => article.GetProperty("npc").GetProperty("statblock");

    private static async Task JoinAsync(
        HttpClient gameMaster, HttpClient player, string campaignId, string role = "PLAYER")
    {
        var invited = await MutateAsync(
            gameMaster,
            "inviteToCampaign",
            "campaign { membership { invitations { token } } }",
            new { id = campaignId, invitee = new { name = "Gus" }, role });
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();
        await MutateAsync(player, "acceptInvitation", "invitation { campaignId }", new { token });
    }

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            $"query($id: ID!) {{ node(id: $id) {{ ... on Article {{ {NpcFields} }} }} }}", new { id });
        return result.GetProperty("data").GetProperty("node");
    }

    private static async Task<JsonElement> ListAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { articles { name parentId isReleased } } }", new { id });
        return result.GetProperty("data").GetProperty("campaign").GetProperty("articles");
    }

    private static async Task<string> CreateArticleAsync(HttpClient client, object input) =>
        (await MutateAsync(client, "createArticle", "article { id }", input)).GetProperty("article").GetProperty("id").GetString()!;

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string fields, object input)
    {
        var type = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{type}}!) {
              {{mutation}}(input: $input) { {{fields}} errors { ... on Error { message } } }
            }
            """,
            new { input });
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
        return payload;
    }
}
