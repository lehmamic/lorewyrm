using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class CharacterChoiceApiTests : IAsyncLifetime
{
    private const string Drills = "cinder-watch:calling:warden#drills";
    private const string Watchword = "create#watchword";
    private const string Hook = "cinder-watch:tool:fire-hook";
    private const string Sling = "cinder-watch:tool:sling";
    private const string Hatchet = "cinder-watch:tool:hatchet";
    private const string Saw = "cinder-watch:tool:long-saw";
    private const string Lance = "cinder-watch:tool:ash-lance";

    private static readonly string Fixture = Path.Combine(
        Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "cinder-watch", "dist");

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
    public async Task TheOwnerAndTheGameMasterChangeAMarkedChoiceAndNobodyElse()
    {
        using var gameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var otherPlayer = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
        using var stranger = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, otherPlayer, campaign);
        var id = await FinishedAsync(player, campaign);

        Assert.Null(await ChangeAsync(player, id, Drills, Entries(Saw, Sling)));
        Assert.Null(await ChangeAsync(gameMaster, id, Watchword, Options("keen")));
        foreach (var other in (HttpClient[])[otherPlayer, stranger])
        {
            var result = await other.GraphQLAsync(
                Mutation, new { input = new { id, key = Watchword, selection = Options("steady") } }, allowErrors: true);
            Assert.Equal("NOT_FOUND", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        }

        var character = await ReadAsync(player, id);
        var choices = JsonNode.Parse(character.GetProperty("state").GetString()!)!["choices"]!;
        Assert.Equal(Entries(Saw, Sling), choices[Drills]!.ToJsonString());
        Assert.Equal(Options("keen"), choices[Watchword]!.ToJsonString());
        Assert.Equal(Options("tower"), choices["create#home"]!.ToJsonString());
        var stats = character.GetProperty("calculation").GetProperty("stats").GetString()!;
        var actions = JsonNode.Parse(stats)!["actions"]!.AsArray().Select(action => action!["id"]!.GetValue<string>()).ToList();
        Assert.Contains("use-long-saw", actions);
    }

    [Fact]
    public async Task RefusesWhatCreationRefusesAndStoresNothing()
    {
        using var gameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        var id = await FinishedAsync(gameMaster, campaign);
        var before = (await ReadAsync(gameMaster, id)).GetProperty("state").GetString();

        Assert.Equal("Drill exactly two tools.", await ChangeAsync(gameMaster, id, Drills, Entries(Saw)));
        Assert.Equal(
            "Sling and hatchet share a belt loop: drill only one of them.",
            await ChangeAsync(gameMaster, id, Drills, Entries(Sling, Hatchet)));
        Assert.Equal(
            "Heirlooms need the permission of the game master.",
            await ChangeAsync(gameMaster, id, Drills, Entries(Lance, Hook)));
        Assert.Equal(
            "The choice 'create#home' cannot be changed after the character was created.",
            await ChangeAsync(gameMaster, id, "create#home", Options("ditch")));
        Assert.Equal(
            "The character has not made the choice 'create#motto'.",
            await ChangeAsync(gameMaster, id, "create#motto", Options("first-up")));
        Assert.Equal(
            "The character has not made the choice 'create#nothing'.",
            await ChangeAsync(gameMaster, id, "create#nothing", Options("first-up")));
        Assert.StartsWith(
            "The selection is no valid JSON", await ChangeAsync(gameMaster, id, Watchword, "{"), StringComparison.Ordinal);
        Assert.StartsWith(
            "The selection is not valid", await ChangeAsync(gameMaster, id, Watchword, "[]"), StringComparison.Ordinal);
        Assert.Equal(before, (await ReadAsync(gameMaster, id)).GetProperty("state").GetString());

        Assert.Null(Refusal(await MutateAsync(
            gameMaster, "startCharacterWorkflow", "StartCharacterWorkflowInput", new { id, workflowId = "level-up" })));
        Assert.Equal(
            "Finish the open workflow of this character first.",
            await ChangeAsync(gameMaster, id, Watchword, Options("keen")));
    }

    [Fact]
    public async Task KeepsAPickTheRuleOptionsNoLongerAllow()
    {
        using var gameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        var id = await FinishedAsync(gameMaster, campaign);
        await SetHeirloomsAsync(gameMaster, campaign, isEnabled: true);
        Assert.Null(await ChangeAsync(gameMaster, id, Drills, Entries(Lance, Hook)));
        await SetHeirloomsAsync(gameMaster, campaign, isEnabled: false);

        var kept = JsonNode.Parse((await ReadAsync(gameMaster, id)).GetProperty("keptChoices").GetString()!)!;

        Assert.Equal(Entries(Lance, Hook), kept["choices"]![Drills]!.ToJsonString());
        Assert.Null(await ChangeAsync(gameMaster, id, Drills, Entries(Lance, Sling)));
        Assert.Null(await ChangeAsync(gameMaster, id, Drills, Entries(Saw, Sling)));
        Assert.Equal(
            "Heirlooms need the permission of the game master.",
            await ChangeAsync(gameMaster, id, Drills, Entries(Lance, Sling)));
    }

    [Theory]
    [MemberData(nameof(BookClient.GameMastersAndCharacters), MemberType = typeof(BookClient))]
    public async Task OnlyAnOwnCharacterChangesAChoiceToAToolOfALockedBook(bool isAdministrator, string whose)
    {
        const string book = "cinder-watch:sample-book";
        const string pike = "cinder-watch:tool:reed-pike";
        await _factory.ImportBookAsync("cinder-watch", "sample-book", new
        {
            id = pike,
            type = "tool",
            schemaVersion = 1,
            name = new { en = "Reed Pike", de = "Schilfspieß" },
            description = new { en = "Invented test text.", de = "Erfundener Testtext." },
            sources = new[] { new { source = "sample-book", page = 1 } },
            data = new { kind = "strike", die = "1d6", damageType = "pierce" },
        });
        using var gameMaster = await _factory.CreateGameMasterAsync(isAdministrator, book);
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        await _factory.JoinAsync(campaign, player);
        var id = await BookClient.StartCharacterAsync(gameMaster, player, campaign, whose);
        await CompleteAsync(gameMaster, id);

        if (whose != "own")
        {
            var before = (await ReadAsync(gameMaster, id)).ToString();
            var refusal = await ChangeAsync(gameMaster, id, Drills, Entries(pike, Sling));
            Assert.Contains("not available", refusal, StringComparison.Ordinal);
            Assert.Contains("Reed Pike", refusal, StringComparison.Ordinal);
            Assert.Equal(before, (await ReadAsync(gameMaster, id)).ToString());
            await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaign, book);
        }

        Assert.Null(await ChangeAsync(gameMaster, id, Drills, Entries(pike, Sling)));
    }

    private const string Mutation =
        "mutation($input: ChangeCharacterChoiceInput!) { changeCharacterChoice(input: $input) "
        + "{ character { id } errors { ... on Error { message } } } }";

    private static string Entries(params string[] ids) => JsonSerializer.Serialize(new { entries = ids });

    private static string Options(params string[] ids) => JsonSerializer.Serialize(new { options = ids });

    private static async Task<string?> ChangeAsync(HttpClient client, string id, string key, string selection)
    {
        var result = await client.GraphQLAsync(Mutation, new { input = new { id, key, selection } });

        return Refusal(result.GetProperty("data").GetProperty("changeCharacterChoice"));
    }

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { state keptChoices calculation { stats } } }", new { id });

        return result.GetProperty("data").GetProperty("character");
    }

    private static async Task SetHeirloomsAsync(HttpClient client, string campaign, bool isEnabled) =>
        Assert.Null(Refusal(await MutateAsync(
            client,
            "changeCampaignRuleOptions",
            "ChangeCampaignRuleOptionsInput",
            new { id = campaign, options = new[] { new { optionId = "heirlooms", isEnabled } } })));

    private static async Task<string> FinishedAsync(HttpClient client, string campaign)
    {
        var started = await client.GraphQLAsync(
            "mutation($input: StartCharacterInput!) { startCharacter(input: $input) { character { id } } }",
            new { input = new { campaignId = campaign, workflowId = "create" } });
        var id = started.GetProperty("data").GetProperty("startCharacter").GetProperty("character").GetProperty("id").GetString()!;
        await CompleteAsync(client, id);

        return id;
    }

    private static async Task CompleteAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });
        var state = JsonNode.Parse(
            result.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!)!;
        state["entries"] = new JsonArray(new JsonObject { ["id"] = "cinder-watch:calling:warden" });
        state["choices"]![Drills] = JsonNode.Parse(Entries(Hook, Sling));
        state["choices"]![Watchword] = JsonNode.Parse(Options("steady"));
        state["choices"]!["create#home"] = JsonNode.Parse(Options("tower"));
        Assert.Null(Refusal(await MutateAsync(
            client, "saveCharacterDraft", "SaveCharacterDraftInput",
            new { id, stepId = "review", state = state.ToJsonString(), name = "Mira" })));
        Assert.Null(Refusal(await MutateAsync(
            client, "completeCharacterWorkflow", "CompleteCharacterWorkflowInput", new { id })));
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
