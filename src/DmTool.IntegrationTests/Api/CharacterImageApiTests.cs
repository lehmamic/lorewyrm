using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class CharacterImageApiTests(SharedApi factory)
{
    private const string Fights = "run { fights { fighters { name characterId avatarImageId } } }";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ShowsTheImagesOnlyToThoseWhoSeeTheCharacter()
    {
        using var table = await CreateTableAsync();
        var (gameMaster, owner, otherPlayer) = table;
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Sam");
        var id = await CreateCharacterAsync(owner, table.CampaignId);
        var avatar = await UploadAsync(owner);
        var cover = await UploadAsync(gameMaster);

        await ChangeImagesAsync(gameMaster, id, null, cover);
        var changed = await ChangeImagesAsync(owner, id, avatar, cover);

        Assert.Equal((avatar, cover), Images(changed));
        Assert.Equal((avatar, cover), Images(await ReadAsync(gameMaster, id)));
        foreach (var image in new[] { avatar, cover })
        {
            Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(owner, image));
            Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(gameMaster, image));
            Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(otherPlayer, image));
            Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(stranger, image));
        }

        var removed = await ChangeImagesAsync(gameMaster, id, null, cover);

        Assert.Equal((null, cover), Images(removed));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(gameMaster, avatar));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(otherPlayer, avatar));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(owner, avatar));
    }

    [Fact]
    public async Task RefusesWithoutTheRightToEditAndForAnImageOfSomebodyElse()
    {
        using var table = await CreateTableAsync();
        var (gameMaster, owner, otherPlayer) = table;
        var id = await CreateCharacterAsync(owner, table.CampaignId);
        var avatar = await UploadAsync(owner);
        await ChangeImagesAsync(owner, id, avatar, null);

        var others = await UploadAsync(otherPlayer);
        var refused = await TryChangeImagesAsync(otherPlayer, id, others, null);
        var refusedAliases = await otherPlayer.GraphQLAsync(
            "mutation($input: ChangeCharacterAliasesInput!) { changeCharacterAliases(input: $input) { character { id } } }",
            new { input = new { id, aliases = new[] { "Red" } } },
            allowErrors: true);
        Assert.Equal(ErrorOf(refusedAliases), ErrorOf(refused));

        var gameMasters = await UploadAsync(gameMaster);
        Assert.Contains("image", ErrorOf(await TryChangeImagesAsync(owner, id, gameMasters, null)), StringComparison.Ordinal);
        Assert.Contains("image", ErrorOf(await TryChangeImagesAsync(gameMaster, id, null, avatar)), StringComparison.Ordinal);
        Assert.Contains(
            "image", ErrorOf(await TryChangeImagesAsync(owner, id, Guid.NewGuid().ToString(), null)), StringComparison.Ordinal);
        Assert.Equal((avatar, null), Images(await ReadAsync(owner, id)));

        Assert.Equal((avatar, gameMasters), Images(await ChangeImagesAsync(gameMaster, id, avatar, gameMasters)));
    }

    [Fact]
    public async Task TakesTheImagesFromTheGameMasterWhenTheCharacterLeavesOrIsDeleted()
    {
        using var table = await CreateTableAsync();
        var (gameMaster, owner, _) = table;
        var id = await CreateCharacterAsync(owner, table.CampaignId);
        var avatar = await UploadAsync(owner);
        var cover = await UploadAsync(gameMaster);
        await ChangeImagesAsync(owner, id, avatar, null);
        await ChangeImagesAsync(gameMaster, id, avatar, cover);
        var session = await StartFightAsync(gameMaster, table.CampaignId, []);
        Assert.Equal(avatar, Assert.Single(await FightersAsync(gameMaster, session)).Avatar);
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(owner, cover));

        await owner.GraphQLAsync(
            "mutation($id: ID!) { removeCharacterFromCampaign(input: { id: $id }) { character { id } } }", new { id });

        Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(gameMaster, avatar));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(gameMaster, cover));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(owner, avatar));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(owner, cover));
        var former = Assert.Single(await FightersAsync(gameMaster, session));
        Assert.Equal((id, null), (former.CharacterId, former.Avatar));

        await owner.GraphQLAsync("mutation($id: ID!) { deleteCharacter(input: { id: $id }) { id } }", new { id });

        Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(owner, cover));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(gameMaster, avatar));
    }

    [Fact]
    public async Task ShowsTheAvatarsOfPlayerCharactersAndNpcsInAFight()
    {
        using var table = await CreateTableAsync();
        var (gameMaster, owner, _) = table;
        var id = await CreateCharacterAsync(owner, table.CampaignId);
        var avatar = await UploadAsync(owner);
        await ChangeImagesAsync(owner, id, avatar, null);
        var vex = (await gameMaster.GraphQLAsync(
                "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
                new { input = new { campaignId = table.CampaignId, name = "Vex", category = "PERSON" } }))
            .GetProperty("data").GetProperty("createArticle").GetProperty("article").GetProperty("id").GetString()!;
        var npc = (await gameMaster.GraphQLAsync(
                "mutation($input: StartNpcCharacterInput!) { startNpcCharacter(input: $input) { character { id } } }",
                new { input = new { articleId = vex } }))
            .GetProperty("data").GetProperty("startNpcCharacter").GetProperty("character").GetProperty("id").GetString()!;
        var npcAvatar = await UploadAsync(gameMaster);
        await ChangeImagesAsync(gameMaster, npc, npcAvatar, null);
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(gameMaster, npcAvatar));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(owner, npcAvatar));

        var guard = (await gameMaster.GraphQLAsync(
                "mutation($input: CreateStatblockInput!) { createStatblock(input: $input) { statblock { id } } }",
                new { input = new { campaignId = table.CampaignId, name = "Guard", data = "{}" } }))
            .GetProperty("data").GetProperty("createStatblock").GetProperty("statblock").GetProperty("id").GetString();

        var session = await StartFightAsync(
            gameMaster,
            table.CampaignId,
            [
                new { name = "Vex", npcId = vex, side = "ENEMY", quantity = 1 },
                new { name = "Guard", statblockId = guard, side = "ENEMY", quantity = 30 },
            ]);

        var fighters = await FightersAsync(gameMaster, session);
        Assert.Equal(32, fighters.Length);
        Assert.Equal(avatar, fighters.Single(fighter => fighter.CharacterId == id).Avatar);
        Assert.Equal(npcAvatar, fighters.Single(fighter => fighter.CharacterId == npc).Avatar);
        Assert.All(fighters.Where(fighter => fighter.CharacterId is null), fighter => Assert.Null(fighter.Avatar));

        var seen = await owner.GraphQLAsync($"query($id: ID!) {{ node(id: $id) {{ ... on Session {{ {Fights} }} }} }}", new { id = session });
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("data").GetProperty("node").GetProperty("run").ValueKind);
    }

    private async Task<Table> CreateTableAsync()
    {
        var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var owner = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var otherPlayer = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var campaignId = await gameMaster.CreateCampaignAsync();
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, owner, campaignId);
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, otherPlayer, campaignId);
        return new Table(gameMaster, owner, otherPlayer, campaignId);
    }

    private static async Task<string> CreateCharacterAsync(HttpClient owner, string campaignId)
    {
        var id = await owner.StartCharacterAsync(campaignId);
        await owner.FinishCharacterAsync(id);
        return id;
    }

    private static async Task<string> UploadAsync(HttpClient client)
    {
        var result = await client.GraphQLAsync(
            "mutation($data: Base64String!) { uploadImage(input: { contentType: \"image/png\", data: $data }) { imageId } }",
            new { data = Convert.ToBase64String([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) });
        return result.GetProperty("data").GetProperty("uploadImage").GetProperty("imageId").GetString()!;
    }

    private static Task<JsonElement> TryChangeImagesAsync(HttpClient client, string id, string? avatar, string? cover) =>
        client.GraphQLAsync(
            """
            mutation($input: ChangeCharacterImagesInput!) {
              changeCharacterImages(input: $input) {
                character { images { avatarImageId coverImageId } } errors { ... on Error { message } }
              }
            }
            """,
            new { input = new { id, images = new { avatarImageId = avatar, coverImageId = cover } } },
            allowErrors: true);

    private static async Task<JsonElement> ChangeImagesAsync(HttpClient client, string id, string? avatar, string? cover)
    {
        var result = await TryChangeImagesAsync(client, id, avatar, cover);
        Assert.False(result.TryGetProperty("errors", out _), result.GetRawText());
        return result.GetProperty("data").GetProperty("changeCharacterImages").GetProperty("character");
    }

    private static string ErrorOf(JsonElement result) =>
        Assert.Single(result.GetProperty("errors").EnumerateArray()).GetProperty("message").GetString()!;

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync("query($id: ID!) { character(id: $id) { images { avatarImageId coverImageId } } }", new { id }))
            .GetProperty("data").GetProperty("character");

    private static (string? Avatar, string? Cover) Images(JsonElement character)
    {
        var images = character.GetProperty("images");
        return (images.GetProperty("avatarImageId").GetString(), images.GetProperty("coverImageId").GetString());
    }

    private static async Task<HttpStatusCode> StatusOfAsync(HttpClient client, string image)
    {
        using var response = await client.GetAsync($"/images/{image}", Token);
        return response.StatusCode;
    }

    private static async Task<string> StartFightAsync(HttpClient gameMaster, string campaignId, object[] combatants)
    {
        var id = (await gameMaster.GraphQLAsync(
                "mutation($input: CreateSessionInput!) { createSession(input: $input) { session { id } } }",
                new { input = new { campaignId, title = "One" } }))
            .GetProperty("data").GetProperty("createSession").GetProperty("session").GetProperty("id").GetString()!;
        var encounterId = (await gameMaster.GraphQLAsync(
                "mutation($input: CreateEncounterInput!) { createEncounter(input: $input) { encounter { id } } }",
                new { input = new { campaignId, title = "Ambush" } }))
            .GetProperty("data").GetProperty("createEncounter").GetProperty("encounter").GetProperty("id").GetString()!;
        var changed = await gameMaster.GraphQLAsync(
            "mutation($input: ChangeEncounterCombatantsInput!) { changeEncounterCombatants(input: $input) { "
            + "encounter { id } errors { ... on Error { message } } } }",
            new { input = new { id = encounterId, combatants } });
        var payload = changed.GetProperty("data").GetProperty("changeEncounterCombatants");
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());
        await gameMaster.GraphQLAsync(
            "mutation($input: StartSessionFightInput!) { startSessionFight(input: $input) { session { id } } }",
            new { input = new { id, encounterId } });
        return id;
    }

    private static async Task<(string? CharacterId, string? Avatar)[]> FightersAsync(HttpClient client, string session)
    {
        var result = await client.GraphQLAsync(
            $"query($id: ID!) {{ node(id: $id) {{ ... on Session {{ {Fights} }} }} }}", new { id = session });
        return
        [
            .. result.GetProperty("data").GetProperty("node").GetProperty("run").GetProperty("fights")[0]
                .GetProperty("fighters").EnumerateArray()
                .Select(fighter => (
                    fighter.GetProperty("characterId").GetString(), fighter.GetProperty("avatarImageId").GetString())),
        ];
    }

    private sealed record Table(HttpClient GameMaster, HttpClient Owner, HttpClient OtherPlayer, string CampaignId) : IDisposable
    {
        public void Deconstruct(out HttpClient gameMaster, out HttpClient owner, out HttpClient otherPlayer) =>
            (gameMaster, owner, otherPlayer) = (GameMaster, Owner, OtherPlayer);

        public void Dispose()
        {
            GameMaster.Dispose();
            Owner.Dispose();
            OtherPlayer.Dispose();
        }
    }
}
