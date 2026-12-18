using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class NpcApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private const string NpcFields =
        "id name isReleased sourceKey parentId content viewerCanEdit references { field target { name } } "
        + "npc { appearance relationships rumours secret statblock { entryId statblockId statblock { name } } loot { entryId text } }";

    [Fact]
    public async Task PlayersReadAReleasedNpcWithoutItsSecrets()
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
            references = new[] { new { field = "affiliation", targetId = faction } },
            npc = new
            {
                appearance = "A scar",
                relationships = "Trusts nobody",
                secret = "Hidden crown spy",
                statblock = new { entryId = CaveToad },
                loot = new object[] { new { entryId = CaveToad }, new { text = "2W6 hidden pearls" } },
            },
        });
        var npc = saved.GetProperty("article").GetProperty("npc");
        Assert.Equal("Hidden crown spy", npc.GetProperty("secret").GetString());
        Assert.Equal(CaveToad, npc.GetProperty("statblock").GetProperty("entryId").GetString());
        Assert.Equal(2, npc.GetProperty("loot").GetArrayLength());

        Assert.Equal(JsonValueKind.Null, (await ReadAsync(player, vex)).ValueKind);
        Assert.Empty((await ListAsync(player, campaignId)).EnumerateArray());

        await MutateAsync(gameMaster, "setArticleRelease", "article { isReleased }", new { id = vex, isReleased = true });

        var seen = await ReadAsync(player, vex);
        Assert.Equal("A scar", seen.GetProperty("npc").GetProperty("appearance").GetString());
        Assert.Equal("Trusts nobody", seen.GetProperty("npc").GetProperty("relationships").GetString());
        Assert.False(seen.GetProperty("viewerCanEdit").GetBoolean());
        foreach (var secret in new[] { "secret", "statblock", "loot" })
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

    private static JsonElement Statblock(JsonElement article) => article.GetProperty("npc").GetProperty("statblock");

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
