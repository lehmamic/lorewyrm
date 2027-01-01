using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class RuleOptionAndAdditionApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Heron = "reed-ferry:tongue:heron-call";
    private const string Eel = "reed-ferry:tongue:eel-murmur";
    private const string Court = "reed-ferry:tongue:drowned-court";
    private const string Signs = "reed-ferry:tongue:reed-signs";
    private const string Tongues = "reed-ferry:crew:pole#tongues";
    private const string Learned = "level-up#learned";
    private const string Locked = "Rare tongues need the permission of the game master.";

    private const string Fields =
        "character { id viewerAdditionAccess viewerCanChangeAdditions ruleOptions { optionId isEnabled } "
        + "additions { entryId role note isFromGameMaster addedAt } draft { state kept } play }";

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("reed-ferry");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task SetsOptionsOfACampaignAndRefusesOthers()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("reed-ferry");

        var changed = await ChangeOptionsAsync(gameMaster, campaign, "rare-tongues");

        var option = Assert.Single(changed.GetProperty("campaign").GetProperty("ruleOptions").EnumerateArray());
        Assert.Equal("rare-tongues", option.GetProperty("optionId").GetString());
        Assert.True(option.GetProperty("isEnabled").GetBoolean());
        Assert.Equal(
            "The rule plugin has no rule option 'unknown'.",
            Refusal(await ChangeOptionsAsync(gameMaster, campaign, "unknown")));
        var hidden = await ChangeOptionsAsync(stranger, campaign, "rare-tongues", allowErrors: true);
        Assert.Equal(JsonValueKind.Undefined, hidden.ValueKind);
    }

    [Fact]
    public async Task AddsAndRemovesAnEntryOfAFinishedCharacterAndNamesTheKeptChoices()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("reed-ferry");
        await ChangeOptionsAsync(gameMaster, campaign, "rare-tongues");
        var id = await FinishedAsync(gameMaster, campaign);

        var added = await AddAsync(gameMaster, new { id, kindId = "tongue", entryId = Heron, note = " On the river " });

        var character = added.GetProperty("character");
        Assert.True(character.GetProperty("viewerCanChangeAdditions").GetBoolean());
        Assert.Single(character.GetProperty("ruleOptions").EnumerateArray());
        var addition = Assert.Single(character.GetProperty("additions").EnumerateArray());
        Assert.Equal(Heron, addition.GetProperty("entryId").GetString());
        Assert.Equal("speaker", addition.GetProperty("role").GetString());
        Assert.Equal("On the river", addition.GetProperty("note").GetString());
        Assert.True(addition.GetProperty("isFromGameMaster").GetBoolean());

        Assert.Equal(
            "This character already has this addition.",
            Refusal(await AddAsync(gameMaster, new { id, kindId = "tongue", entryId = Heron })));
        Assert.Equal(
            "The rule plugin has no addition kind 'boat'.",
            Refusal(await AddAsync(gameMaster, new { id, kindId = "boat", entryId = Heron })));
        Assert.Equal(
            "The note of an addition must not exceed 200 characters.",
            Refusal(await AddAsync(
                gameMaster,
                new { id, kindId = "tongue", entryId = "reed-ferry:tongue:eel-murmur", note = new string('a', 201) })));
        Assert.Equal(
            JsonValueKind.Undefined,
            (await AddAsync(stranger, new { id, kindId = "tongue", entryId = Heron }, allowErrors: true)).ValueKind);

        var started = await MutateAsync(
            gameMaster, "startCharacterWorkflow", "StartCharacterWorkflowInput", Fields, new { id, workflowId = "level-up" });
        var kept = JsonDocument.Parse(
            started.GetProperty("character").GetProperty("draft").GetProperty("kept").GetString()!).RootElement;
        Assert.Equal("reed-ferry:crew:pole", Assert.Single(kept.GetProperty("entries").EnumerateArray()).GetString());

        var removed = await MutateAsync(
            gameMaster, "removeCharacterAddition", "RemoveCharacterAdditionInput", Fields, new { id, entryId = Heron });
        Assert.Empty(removed.GetProperty("character").GetProperty("additions").EnumerateArray());

        var restored = await RestoreAsync(gameMaster, new { id, entryId = Heron });
        Assert.Equal(
            Assert.Single(started.GetProperty("character").GetProperty("additions").EnumerateArray()).GetRawText(),
            Assert.Single(restored.GetProperty("character").GetProperty("additions").EnumerateArray()).GetRawText());
        Assert.Equal(
            "This addition can no longer be restored.", Refusal(await RestoreAsync(gameMaster, new { id, entryId = Heron })));
    }

    [Fact]
    public async Task ChecksCreationLevelUpsAndChangesWithTheOptionsAndSparesKeptChoices()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("reed-ferry");
        var id = await StartInAsync(gameMaster, campaign);

        Assert.Equal(Locked, await FinishAsync(gameMaster, id, "review", state => Join(state, Heron)));
        await ChangeOptionsAsync(gameMaster, campaign, "rare-tongues");
        Assert.Null(await FinishAsync(gameMaster, id, "review", state => Join(state, Heron)));

        await StartWorkflowAsync(gameMaster, id, "level-up");
        Assert.Null(await FinishAsync(gameMaster, id, "learn", state => Pick(state, Learned, Eel)));
        await ChangeOptionsAsync(gameMaster, campaign, "rare-tongues", isEnabled: false);

        await StartWorkflowAsync(gameMaster, id, "level-up");
        Assert.Equal(Locked, await FinishAsync(gameMaster, id, "learn", state => Pick(state, Learned, Court)));
        Assert.Null(await FinishAsync(gameMaster, id, "learn", state => Pick(state, Learned, Signs)));

        await StartWorkflowAsync(gameMaster, id, "change");
        Assert.Equal(Locked, await FinishAsync(gameMaster, id, "review", state => Pick(state, Tongues, Heron, Court)));
        Assert.Null(await FinishAsync(gameMaster, id, "review", state => Pick(state, Tongues, Heron, Signs)));
    }

    [Fact]
    public async Task ChecksACharacterWithoutACampaignWithTheDefaults()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        var started = await owner.GraphQLAsync(
            """mutation { startOwnCharacter(input: { ruleSystemId: "reed-ferry" }) { character { id } } }""");
        var id = started.GetProperty("data").GetProperty("startOwnCharacter").GetProperty("character")
            .GetProperty("id").GetString()!;

        Assert.Equal(Locked, await FinishAsync(owner, id, "review", state => Join(state, Heron)));
        Assert.Null(await FinishAsync(owner, id, "review", state => Join(state, Signs)));
    }

    [Fact]
    public async Task CalculatesAnAdditionAndLetsThePlayerChangeOnlyOwnEntriesOfOpenKinds()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaign = await gameMaster.CreateCampaignAsync("reed-ferry");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        var id = await FinishedAsync(player, campaign);
        var charm = new { id, kindId = "keepsake", entryId = "reed-ferry:keepsake:otter-charm" };
        var tongue = new { id, kindId = "tongue", entryId = Signs };
        var charmId = new { id, charm.entryId };

        Assert.Equal(JsonValueKind.Undefined, (await AddAsync(player, tongue, allowErrors: true)).ValueKind);
        Assert.Equal(
            "The entry 'reed-ferry:tongue:first-speech' cannot be added as 'tongue'.",
            Refusal(await AddAsync(
                gameMaster, new { id, kindId = "tongue", entryId = "reed-ferry:tongue:first-speech" })));
        var own = (await AddAsync(player, charm)).GetProperty("character");
        Assert.Equal("OWN_ENTRIES", own.GetProperty("viewerAdditionAccess").GetString());
        Assert.False(own.GetProperty("viewerCanChangeAdditions").GetBoolean());
        Assert.False(Assert.Single(own.GetProperty("additions").EnumerateArray()).GetProperty("isFromGameMaster").GetBoolean());
        Assert.Equal(3, await ReachAsync(player, id));

        Assert.Null(Refusal(await RemoveAsync(player, charmId)));
        Assert.Equal(1, await ReachAsync(player, id));
        Assert.Null(Refusal(await RestoreAsync(player, charmId)));
        Assert.Equal(3, await ReachAsync(player, id));
        Assert.Null(Refusal(await RemoveAsync(player, charmId)));

        var given = (await AddAsync(gameMaster, charm)).GetProperty("character");
        Assert.Equal("ALL", given.GetProperty("viewerAdditionAccess").GetString());
        Assert.Equal(JsonValueKind.Undefined, (await RemoveAsync(player, charmId, allowErrors: true)).ValueKind);
        Assert.Null(Refusal(await RemoveAsync(gameMaster, charmId)));
        Assert.Equal(1, await ReachAsync(player, id));
        Assert.Equal(JsonValueKind.Undefined, (await RestoreAsync(player, charmId, allowErrors: true)).ValueKind);
        Assert.Null(Refusal(await RestoreAsync(gameMaster, charmId)));
        Assert.Equal(3, await ReachAsync(player, id));
    }

    [Fact]
    public async Task TakesWhatATuneCostsOnTheTermsOfThePluginAndRefusesALockedOne()
    {
        const string ebbHum = "reed-ferry:tune:ebb-hum";
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaign = await gameMaster.CreateCampaignAsync("reed-ferry");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        var id = await StartInAsync(player, campaign);
        Assert.Null(await FinishAsync(player, id, "review", state =>
        {
            state["entries"] = new JsonArray(new JsonObject { ["id"] = "reed-ferry:crew:net" });
            Pick(state, "reed-ferry:crew:net#tongues", "reed-ferry:tongue:marsh-cant");
        }));
        Assert.Null(Refusal(await MutateAsync(
            player, "changeCharacterPlay", "ChangeCharacterPlayInput", "character { id }",
            new
            {
                id,
                patch = """{"values":{"shells":20},"inventory":{"sheet-1":{"entry":"reed-ferry:gear:tune-sheet","quantity":1,"holds":"reed-ferry:tune:ebb-hum"}}}""",
            })));

        Assert.Equal(
            "'reed-ferry:tune:flood-chant' is locked for this character: Needs level 3.",
            Refusal(await AddAsync(
                player, new { id, kindId = "tune", entryId = "reed-ferry:tune:flood-chant", way = "elder" })));
        var failed = await AddAsync(player, new { id, kindId = "tune", entryId = ebbHum, way = "sheet", rollTotal = 9 });
        var learned = await AddAsync(player, new { id, kindId = "tune", entryId = ebbHum, way = "elder" });

        Assert.False(failed.GetProperty("isAdded").GetBoolean());
        Assert.Empty(failed.GetProperty("character").GetProperty("additions").EnumerateArray());
        Assert.True(learned.GetProperty("isAdded").GetBoolean());
        Assert.Equal(
            ebbHum,
            Assert.Single(learned.GetProperty("character").GetProperty("additions").EnumerateArray())
                .GetProperty("entryId").GetString());
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse("""{"values":{"shells":5},"inventory":{}}"""),
            JsonNode.Parse(learned.GetProperty("character").GetProperty("play").GetString()!)));
    }

    [Theory]
    [MemberData(nameof(BookClient.GameMastersAndCharacters), MemberType = typeof(BookClient))]
    public async Task OnlyAnOwnCharacterGetsAnAdditionOfALockedBook(bool isAdministrator, string whose)
    {
        const string book = "reed-ferry:sample-book";
        const string chant = "reed-ferry:tongue:otter-chant";
        await factory.ImportBookAsync("reed-ferry", "sample-book", new
        {
            id = chant,
            type = "tongue",
            schemaVersion = 1,
            name = new { en = "Otter Chant", de = "Ottergesang" },
            description = new { en = "Invented test text.", de = "Erfundener Testtext." },
            sources = new[] { new { source = "sample-book", page = 1 } },
        });
        using var gameMaster = await factory.CreateGameMasterAsync(isAdministrator, book);
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("reed-ferry");
        await factory.JoinAsync(campaign, player);
        var id = await BookClient.StartCharacterAsync(gameMaster, player, campaign, whose);
        Assert.Null(await FinishAsync(gameMaster, id, "review", state => Join(state, "reed-ferry:tongue:marsh-cant")));
        var addition = new { id, kindId = "tongue", entryId = chant };

        if (whose != "own")
        {
            var before = await StoredAsync(gameMaster, id);
            var refusal = Refusal(await AddAsync(gameMaster, addition));
            Assert.Contains("not available", refusal, StringComparison.Ordinal);
            Assert.Contains("Otter Chant", refusal, StringComparison.Ordinal);
            Assert.Equal(before, await StoredAsync(gameMaster, id));
            await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaign, book);
        }

        Assert.Null(Refusal(await AddAsync(gameMaster, addition)));
    }

    private static async Task<string> StoredAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { state additions { entryId } calculation { stats } } }", new { id }))
        .GetProperty("data").GetProperty("character").ToString();

    private static async Task<int> ReachAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { calculation { stats } } }", new { id });
        var stats = result.GetProperty("data").GetProperty("character").GetProperty("calculation").GetProperty("stats");

        return JsonDocument.Parse(stats.GetString()!).RootElement.GetProperty("values").GetProperty("reach").GetInt32();
    }

    private static void Join(JsonNode state, string tongue)
    {
        state["entries"] = new JsonArray(new JsonObject { ["id"] = "reed-ferry:crew:pole" });
        Pick(state, Tongues, tongue);
    }

    private static void Pick(JsonNode state, string key, params string[] tongues) =>
        state["choices"]![key] = new JsonObject
        {
            ["entries"] = new JsonArray([.. tongues.Select(tongue => (JsonNode)tongue)]),
        };

    private static async Task<string> StartInAsync(HttpClient client, string campaign)
    {
        var started = await MutateAsync(
            client, "startCharacter", "StartCharacterInput", "character { id }",
            new { campaignId = campaign, workflowId = "create" });

        return started.GetProperty("character").GetProperty("id").GetString()!;
    }

    private static async Task StartWorkflowAsync(HttpClient client, string id, string workflow) =>
        Assert.Null(Refusal(await MutateAsync(
            client, "startCharacterWorkflow", "StartCharacterWorkflowInput", "character { id }",
            new { id, workflowId = workflow })));

    private static async Task<string?> FinishAsync(HttpClient client, string id, string stepId, Action<JsonNode> change)
    {
        var result = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });
        var state = JsonNode.Parse(
            result.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!)!;
        change(state);
        Assert.Null(Refusal(await MutateAsync(
            client, "saveCharacterDraft", "SaveCharacterDraftInput", "character { id }",
            new { id, stepId, state = state.ToJsonString(), name = "Mira" })));

        return Refusal(await MutateAsync(
            client, "completeCharacterWorkflow", "CompleteCharacterWorkflowInput", "character { id }", new { id }));
    }

    private static async Task<string> FinishedAsync(HttpClient client, string campaign)
    {
        var id = await StartInAsync(client, campaign);
        Assert.Null(await FinishAsync(client, id, "review", state => Join(state, "reed-ferry:tongue:marsh-cant")));

        return id;
    }

    private static Task<JsonElement> ChangeOptionsAsync(
        HttpClient client, string campaign, string option, bool allowErrors = false, bool isEnabled = true) =>
        MutateAsync(
            client,
            "changeCampaignRuleOptions",
            "ChangeCampaignRuleOptionsInput",
            "campaign { ruleOptions { optionId isEnabled } }",
            new { id = campaign, options = new[] { new { optionId = option, isEnabled } } },
            allowErrors);

    private static Task<JsonElement> AddAsync(HttpClient client, object input, bool allowErrors = false) =>
        MutateAsync(client, "addCharacterAddition", "AddCharacterAdditionInput", Fields + " isAdded", input, allowErrors);

    private static Task<JsonElement> RemoveAsync(HttpClient client, object input, bool allowErrors = false) =>
        MutateAsync(client, "removeCharacterAddition", "RemoveCharacterAdditionInput", Fields, input, allowErrors);

    private static Task<JsonElement> RestoreAsync(HttpClient client, object input, bool allowErrors = false) =>
        MutateAsync(client, "restoreCharacterAddition", "RestoreCharacterAdditionInput", Fields, input, allowErrors);

    private static string? Refusal(JsonElement payload)
    {
        var errors = payload.GetProperty("errors");
        return errors.ValueKind == JsonValueKind.Null
            ? null
            : Assert.Single(errors.EnumerateArray()).GetProperty("message").GetString();
    }

    private static async Task<JsonElement> MutateAsync(
        HttpClient client,
        string mutation,
        string inputType,
        string selection,
        object input,
        bool allowErrors = false)
    {
        var result = await client.GraphQLAsync(
            $"mutation($input: {inputType}!) {{ {mutation}(input: $input) {{ {selection} errors {{ ... on Error {{ message }} }} }} }}",
            new { input },
            allowErrors);

        if (!result.TryGetProperty("errors", out var errors))
        {
            return result.GetProperty("data").GetProperty(mutation);
        }

        Assert.Contains(
            errors[0].GetProperty("extensions").GetProperty("code").GetString(), (string[])["NOT_FOUND", "FORBIDDEN"]);
        return default;
    }
}
