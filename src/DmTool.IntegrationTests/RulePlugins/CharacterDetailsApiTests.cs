using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class CharacterDetailsApiTests : IAsyncLifetime
{
    private const string Mutation =
        "mutation($input: ChangeCharacterDetailsInput!) { changeCharacterDetails(input: $input) "
        + "{ character { id } errors { ... on Error { message } } } }";

    private static readonly string Fixture = Path.Combine(
        Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "salt-ledger", "dist");

    private readonly ApiFactory _factory = new() { PackPath = string.Empty };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await _factory.InitializeAsync();

        var files = new List<(string, byte[])>();
        foreach (var name in (string[])["manifest.json", "system.js", "pack.json"])
        {
            files.Add((name, await File.ReadAllBytesAsync(Path.Combine(Fixture, name), Token)));
        }

        using var administrator = _factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of([.. files]));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }

    public async ValueTask DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task ChangesOnlyTheSentTextsForTheOwnerAndTheGameMaster()
    {
        using var gameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaign = await gameMaster.CreateCampaignAsync("salt-ledger");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        var id = await FinishedAsync(player, campaign);
        const string past = "Raked salt.\r\n\r\n  **Then left.**\n";

        Assert.Null(await ChangeAsync(player, id, Change("past", past), Change("temper", "wary")));
        Assert.Null(await ChangeAsync(gameMaster, id, Change("eyes", "Grey"), Change("age", "  ")));

        var character = await ReadAsync(player, id);
        var details = DetailsOf(character);
        Assert.Equal(past, details["past"]!.GetValue<string>());
        Assert.Equal("wary", details["temper"]!.GetValue<string>());
        Assert.Equal("Grey", details["eyes"]!.GetValue<string>());
        Assert.False(details.ContainsKey("age"));
        Assert.Equal("Three knots", details["seal"]!.GetValue<string>());
        var stats = character.GetProperty("calculation").GetProperty("stats").GetString()!;
        Assert.Equal("Short and broad", JsonNode.Parse(stats)!["texts"]!["size"]!["en"]!.GetValue<string>());
    }

    [Fact]
    public async Task RefusesWhoMayNotEditAndStoresNothing()
    {
        using var gameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var otherPlayer = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
        using var otherGameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Jon");
        var campaign = await gameMaster.CreateCampaignAsync("salt-ledger");
        await otherGameMaster.CreateCampaignAsync("salt-ledger");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, otherPlayer, campaign);
        var id = await FinishedAsync(player, campaign);
        var before = await StateAsync(player, id);

        foreach (var (other, code) in ((HttpClient, string)[])[(otherPlayer, "FORBIDDEN"), (otherGameMaster, "NOT_FOUND")])
        {
            Assert.Equal(code, await ErrorCodeOfChangeAsync(other, id, Change("eyes", "Red")));
        }

        Assert.Equal(before, await StateAsync(player, id));

        Assert.Null(Refusal(await MutateAsync(
            player, "removeCharacterFromCampaign", "RemoveCharacterFromCampaignInput", new { id })));
        Assert.Equal("NOT_FOUND", await ErrorCodeOfChangeAsync(gameMaster, id, Change("eyes", "Red")));
        Assert.Equal(before, await StateAsync(player, id));
    }

    [Fact]
    public async Task RefusesWhatIsNotAllowedAndStoresNothing()
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await player.CreateCampaignAsync("salt-ledger");
        var id = await FinishedAsync(player, campaign);
        var before = await StateAsync(player, id);
        var valid = Change("eyes", "Red");

        Assert.Equal("There is no field to change.", await ChangeAsync(player, id));
        Assert.Equal("The field 'eyes' is sent twice.", await ChangeAsync(player, id, valid, Change("eyes", null)));
        Assert.Equal(
            "The character has no field 'seal' that can be changed.",
            await ChangeAsync(player, id, valid, Change("seal", "Two knots")));
        Assert.Equal(
            "The character has no field 'nose' that can be changed.",
            await ChangeAsync(player, id, valid, Change("nose", "Long")));
        Assert.Equal(
            "The field 'temper' has no option 'loud'.", await ChangeAsync(player, id, valid, Change("temper", "loud")));
        Assert.Equal(
            "The text of the field 'manner' is longer than 300 characters.",
            await ChangeAsync(player, id, valid, Change("manner", new string('a', 301))));
        Assert.Equal(before, await StateAsync(player, id));
    }

    [Fact]
    public async Task RefusesWhileAWorkflowIsOpenOrTheCharacterIsRetired()
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await player.CreateCampaignAsync("salt-ledger");
        var id = await FinishedAsync(player, campaign);
        var before = await StateAsync(player, id);

        Assert.Null(Refusal(await MutateAsync(
            player, "startCharacterWorkflow", "StartCharacterWorkflowInput", new { id, workflowId = "level-up" })));
        Assert.Equal("Finish the open workflow of this character first.", await ChangeAsync(player, id, Change("eyes", "Red")));
        Assert.Null(Refusal(await MutateAsync(
            player, "discardCharacterWorkflow", "DiscardCharacterWorkflowInput", new { id })));

        Assert.Null(Refusal(await MutateAsync(
            player, "changeCharacterStatus", "ChangeCharacterStatusInput", new { id, status = "RETIRED" })));
        Assert.Equal("Set this character to active first.", await ChangeAsync(player, id, Change("eyes", "Red")));
        Assert.Equal(before, await StateAsync(player, id));
    }

    private static object Change(string fieldId, string? text) => new { fieldId, text };

    private static async Task<string?> ChangeAsync(HttpClient client, string id, params object[] changes)
    {
        var result = await client.GraphQLAsync(Mutation, new { input = new { id, changes } });

        return Refusal(result.GetProperty("data").GetProperty("changeCharacterDetails"));
    }

    private static async Task<string?> ErrorCodeOfChangeAsync(HttpClient client, string id, params object[] changes)
    {
        var result = await client.GraphQLAsync(Mutation, new { input = new { id, changes } }, allowErrors: true);

        return result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString();
    }

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { state calculation { stats } } }", new { id });

        return result.GetProperty("data").GetProperty("character");
    }

    private static async Task<string> StateAsync(HttpClient client, string id) =>
        (await ReadAsync(client, id)).GetProperty("state").GetString()!;

    private static JsonObject DetailsOf(JsonElement character) =>
        JsonNode.Parse(character.GetProperty("state").GetString()!)!["data"]!["details"]!.AsObject();

    private static async Task<string> FinishedAsync(HttpClient client, string campaign)
    {
        var started = await client.GraphQLAsync(
            "mutation($input: StartCharacterInput!) { startCharacter(input: $input) { character { id draft { state } } } }",
            new { input = new { campaignId = campaign, workflowId = "create" } });
        var character = started.GetProperty("data").GetProperty("startCharacter").GetProperty("character");
        var id = character.GetProperty("id").GetString()!;
        var state = JsonNode.Parse(character.GetProperty("draft").GetProperty("state").GetString()!)!;
        state["entries"] = new JsonArray(new JsonObject { ["id"] = "salt-ledger:kin:pitfolk" });
        state["choices"] = new JsonObject
        {
            ["create#tide"] = new JsonObject { ["options"] = new JsonArray("ebb") },
        };
        state["data"] = new JsonObject
        {
            ["details"] = new JsonObject { ["seal"] = "Three knots", ["age"] = "31" },
        };
        Assert.Null(Refusal(await MutateAsync(
            client, "saveCharacterDraft", "SaveCharacterDraftInput",
            new { id, stepId = "review", state = state.ToJsonString(), name = "Mira" })));
        Assert.Null(Refusal(await MutateAsync(
            client, "completeCharacterWorkflow", "CompleteCharacterWorkflowInput", new { id })));

        return id;
    }

    private static string? Refusal(JsonElement payload)
    {
        var errors = payload.GetProperty("errors");
        return errors.ValueKind == JsonValueKind.Null
            ? null
            : Assert.Single(errors.EnumerateArray()).GetProperty("message").GetString();
    }

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string inputType, object input)
    {
        var result = await client.GraphQLAsync(
            $"mutation($input: {inputType}!) {{ {mutation}(input: $input) {{ errors {{ ... on Error {{ message }} }} }} }}",
            new { input });

        return result.GetProperty("data").GetProperty(mutation);
    }
}
