using System.Text.Json;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class CharacterOwnershipApiTests(SharedApi factory)
{
    private const string Fields =
        """
        id name status viewerIsOwner viewerCanChangeOwner owner { userId displayName } ruleSystem { id name }
        currentCampaign { campaignId name viewerCanOpen } assignments { campaign { campaignId } endedAt } origin { characterId campaign { campaignId } }
        """;

    internal const string State =
        """
        {"systemId":"dnd-2024","level":1,"values":{"str":15,"dex":14,"con":13,"int":8,"wis":10,"cha":12},
         "choices":{"dnd-2024:class:fighter#skills":{"entries":["dnd-2024:skill:history","dnd-2024:skill:perception"]},
         "dnd-2024:class:fighter#weapon-mastery-1":{"entries":["dnd-2024:weapon:flail","dnd-2024:weapon:greatsword","dnd-2024:weapon:javelin"]},"dnd-2024:class:fighter#equipment":{"options":["b"]},"dnd-2024:feature:fighter-fighting-style#fighting-style":{"entries":["dnd-2024:feat:defense"]},
         "dnd-2024:background:soldier#tool":{"entries":["dnd-2024:tool:dice"]},"dnd-2024:background:soldier#equipment":{"options":["b"]},
                    "create#alignment":{"options":["neutral"]},"create#ability-method":{"options":["standard-array"]},"create#standard-array":{"assign":{"str":15,"dex":14,"con":13,"int":8,"wis":10,"cha":12}},"create#languages":{"entries":["dnd-2024:language:elvish","dnd-2024:language:giant"]},
                    "dnd-2024:background:soldier#ability-scores":{"assign":{"str":2,"con":1}}},
         "entries":[{"id":"dnd-2024:class:fighter"},{"id":"dnd-2024:background:soldier"},{"id":"dnd-2024:species:orc"}]}
        """;

    [Fact]
    public async Task CreatesAssignsMovesAndTransfersAnOwnCharacter()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var first = await player.CreateCampaignAsync();
        var second = await player.CreateCampaignAsync();

        var id = (await MutateAsync(player, "startOwnCharacter", new { ruleSystemId = "dnd-2024" })).GetProperty("id").GetString()!;
        var plugin = await player.GraphQLAsync("query($id: ID!) { character(id: $id) { rulePlugin { systemId } } }", new { id });
        Assert.Equal(
            "dnd-2024",
            plugin.GetProperty("data").GetProperty("character").GetProperty("rulePlugin").GetProperty("systemId").GetString());
        var page = await player.GraphQLAsync(
            """
            query($campaignId: ID!, $id: ID!, $inCampaign: Boolean!) {
              campaign(id: $campaignId) @include(if: $inCampaign) { id }
              character(id: $id) { currentCampaign { campaignId } }
            }
            """,
            new { campaignId = "", id, inCampaign = false });
        Assert.Equal(JsonValueKind.Object, page.GetProperty("data").GetProperty("character").ValueKind);
        await FinishAsync(player, id);

        var assigned = await MutateAsync(player, "assignCharacter", new { id, campaignId = first });
        Assert.Equal("ACTIVE", assigned.GetProperty("status").GetString());
        Assert.Equal(first, CampaignOf(assigned));

        var moved = await MutateAsync(player, "assignCharacter", new { id, campaignId = second });
        Assert.Equal(second, CampaignOf(moved));
        Assert.Equal(2, moved.GetProperty("assignments").GetArrayLength());

        var copy = await MutateAsync(player, "transferCharacter", new { id, campaignId = first });
        Assert.Equal(id, copy.GetProperty("origin").GetProperty("characterId").GetString());
        Assert.Equal(first, CampaignOf(copy));

        var removed = await MutateAsync(player, "removeCharacterFromCampaign", new { id });
        Assert.Equal(JsonValueKind.Null, removed.GetProperty("currentCampaign").ValueKind);
        Assert.Equal("RETIRED", (await MutateAsync(player, "changeCharacterStatus", new { id, status = "RETIRED" })).GetProperty("status").GetString());
        Assert.Equal(["RETIRED", "ACTIVE"], (await MineAsync(player)).Select(character => character.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task TheGameMasterCreatesACharacterAndHandsItOver()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await host.CreateCampaignAsync();
        var guestId = await JoinAsync(host, guest, campaignId);

        var created = await MutateAsync(host, "startCampaignCharacter", new { campaignId, ownerId = (string?)null });
        var id = created.GetProperty("id").GetString()!;
        Assert.Equal(JsonValueKind.Null, created.GetProperty("owner").ValueKind);
        Assert.Empty(await MineAsync(guest));

        var given = await MutateAsync(host, "changeCharacterOwner", new { id, ownerId = guestId });

        Assert.Equal("Gus", given.GetProperty("owner").GetProperty("displayName").GetString());
        Assert.True(Assert.Single(await MineAsync(guest)).GetProperty("viewerIsOwner").GetBoolean());
    }

    [Fact]
    public async Task ThePlayerRenamesACharacterAndOthersDoNot()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Sam");
        var id = (await MutateAsync(player, "startOwnCharacter", new { ruleSystemId = "dnd-2024" })).GetProperty("id").GetString()!;
        await FinishAsync(player, id);

        var renamed = await MutateAsync(player, "changeCharacterName", new { id, name = "Nela" });
        var refused = await stranger.GraphQLAsync(
            "mutation($input: ChangeCharacterNameInput!) { changeCharacterName(input: $input) { character { id } } }",
            new { input = new { id, name = "Red" } },
            allowErrors: true);
        var blank = await player.GraphQLAsync(
            "mutation($input: ChangeCharacterNameInput!) { changeCharacterName(input: $input) { errors { ... on Error { message } } } }",
            new { input = new { id, name = " " } });

        Assert.Equal("Nela", renamed.GetProperty("name").GetString());
        Assert.NotEmpty(refused.GetProperty("errors").EnumerateArray());
        Assert.NotEmpty(blank.GetProperty("data").GetProperty("changeCharacterName").GetProperty("errors").EnumerateArray());
        Assert.Equal("Nela", Assert.Single(await MineAsync(player)).GetProperty("name").GetString());
    }

    [Fact]
    public async Task OldClientsStillReadTheCampaignOfACharacter()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await player.CreateCampaignAsync();
        await MutateAsync(player, "startCharacter", new { campaignId, workflowId = "create" });

        var result = await player.GraphQLAsync("query($id: ID!) { campaign(id: $id) { characters { campaignId } } }", new { id = campaignId });

        Assert.Equal(
            campaignId,
            result.GetProperty("data").GetProperty("campaign").GetProperty("characters")[0].GetProperty("campaignId").GetString());
    }

    private static string? CampaignOf(JsonElement character) =>
        character.GetProperty("currentCampaign").GetProperty("campaignId").GetString();

    private static async Task FinishAsync(HttpClient client, string id)
    {
        await MutateAsync(client, "saveCharacterDraft", new { id, stepId = "review", state = State, name = "Mira" });
        await MutateAsync(client, "completeCharacterWorkflow", new { id });
    }

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) {
              {{mutation}}(input: $input) { character { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input });

        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());
        return payload.GetProperty("character");
    }

    private static async Task<JsonElement[]> MineAsync(HttpClient client) =>
    [
        .. (await client.GraphQLAsync($$"""{ myCharacters { {{Fields}} } }"""))
            .GetProperty("data").GetProperty("myCharacters").EnumerateArray(),
    ];

    internal static async Task<string> JoinAsync(HttpClient host, HttpClient guest, string campaignId)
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
        var membership = await guest.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { membership { members { userId isViewer } } } }", new { id = campaignId });

        return membership.GetProperty("data").GetProperty("campaign").GetProperty("membership").GetProperty("members")
            .EnumerateArray().Single(member => member.GetProperty("isViewer").GetBoolean()).GetProperty("userId").GetString()!;
    }
}
