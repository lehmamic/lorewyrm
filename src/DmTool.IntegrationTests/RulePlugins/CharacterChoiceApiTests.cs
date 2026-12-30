using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class CharacterChoiceApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Drills = "cinder-watch:calling:warden#drills";
    private const string Watchword = "create#watchword";
    private const string Oath = "cinder-watch:calling:warden#oath";
    private const string Lesson = "cinder-watch:calling:warden#lesson";
    private const string Trade = "cinder-watch:calling:warden#trade";
    private const string Hook = "cinder-watch:tool:fire-hook";
    private const string Sling = "cinder-watch:tool:sling";
    private const string Hatchet = "cinder-watch:tool:hatchet";
    private const string Saw = "cinder-watch:tool:long-saw";
    private const string Lance = "cinder-watch:tool:ash-lance";

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("cinder-watch");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task TheOwnerAndTheGameMasterChangeAMarkedChoiceAndNobodyElse()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var otherPlayer = factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, otherPlayer, campaign);
        var id = await FinishedAsync(player, campaign);

        Assert.Null(await ChangeAsync(player, id, Drills, Entries(Saw, Sling)));
        Assert.Null(await ChangeAsync(gameMaster, id, Watchword, Options("keen")));
        foreach (var (other, code) in ((HttpClient, string)[])[(otherPlayer, "FORBIDDEN"), (stranger, "NOT_FOUND")])
        {
            var result = await other.GraphQLAsync(
                Mutation, new { input = new { id, key = Watchword, selection = Options("steady") } }, allowErrors: true);
            Assert.Equal(code, result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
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
    public async Task ChangesSeveralChoicesTogetherOrNone()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        var id = await FinishedAsync(gameMaster, campaign);
        var before = (await ReadAsync(gameMaster, id)).GetProperty("state").GetString();
        object[] changes =
        [
            new { key = Drills, selection = (string?)Entries(Saw, Sling) },
            new { key = Watchword, selection = (string?)Options("keen") },
        ];
        object[] half = [changes[0], new { key = "create#home", selection = (string?)Options("ditch") }];

        var hidden = await stranger.GraphQLAsync(ChangesMutation, new { input = new { id, changes } }, allowErrors: true);
        Assert.Equal("NOT_FOUND", hidden.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        Assert.Equal(
            "The choice 'create#home' cannot be changed after the character was created.",
            await ChangeAllAsync(gameMaster, id, half));
        Assert.Equal(before, (await ReadAsync(gameMaster, id)).GetProperty("state").GetString());

        Assert.Null(await ChangeAllAsync(gameMaster, id, changes));

        var choices = JsonNode.Parse((await ReadAsync(gameMaster, id)).GetProperty("state").GetString()!)!["choices"]!;
        Assert.Equal(Entries(Saw, Sling), choices[Drills]!.ToJsonString());
        Assert.Equal(Options("keen"), choices[Watchword]!.ToJsonString());
    }

    [Fact]
    public async Task AFollowUpGoesAndComesBackWithItsOpener()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        var id = await FinishedAsync(gameMaster, campaign, new()
        {
            [Oath] = Options("teaching"),
            [Lesson] = Options("knots"),
            [Trade] = Entries("cinder-watch:feature:knot-lore"),
        });
        var before = (await ReadAsync(gameMaster, id)).GetProperty("state").GetString()!;

        Assert.Null(await ChangeAllAsync(gameMaster, id, [Change(Oath, Options("silence")), Change(Lesson, null)]));

        Assert.False(ChoicesOf(await ReadAsync(gameMaster, id)).ContainsKey(Lesson));
        Assert.Equal(
            $"The character has not made the choice '{Lesson}'.",
            await ChangeAllAsync(gameMaster, id, [Change(Lesson, Options("ladders"))]));
        Assert.Equal(
            "Choose the lesson you teach.",
            await ChangeAllAsync(gameMaster, id, [Change(Oath, Options("teaching"))]));

        Assert.Null(await ChangeAllAsync(
            gameMaster, id, [Change(Oath, Options("teaching")), Change(Lesson, Options("knots"))]));

        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse(before), JsonNode.Parse((await ReadAsync(gameMaster, id)).GetProperty("state").GetString()!)));

        Assert.Equal(
            $"The choice '{Trade}' cannot be changed after the character was created.",
            await ChangeAllAsync(gameMaster, id, [Change(Trade, Entries("cinder-watch:feature:ember-eye"))]));
        Assert.Null(await ChangeAsync(gameMaster, id, Oath, Options("silence")));
        Assert.False(ChoicesOf(await ReadAsync(gameMaster, id)).ContainsKey(Lesson));
    }

    [Fact]
    public async Task ALevelUpSwapsWhatThePluginOffersAndKeepsEveryOtherChoice()
    {
        const string knotLore = "cinder-watch:feature:knot-lore";
        const string emberEye = "cinder-watch:feature:ember-eye";
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        var id = await FinishedAsync(gameMaster, campaign, new() { [Trade] = Entries(knotLore) });
        Assert.Null(Refusal(await MutateAsync(
            gameMaster, "startCharacterWorkflow", "StartCharacterWorkflowInput", new { id, workflowId = "level-up" })));
        var result = await gameMaster.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });
        var draft = result.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!;
        async Task<string?> SaveAsync(params (string Key, string Selection)[] changes)
        {
            var state = JsonNode.Parse(draft)!;
            foreach (var (key, selection) in changes)
            {
                state["choices"]![key] = JsonNode.Parse(selection);
            }

            return Refusal(await MutateAsync(
                gameMaster, "saveCharacterDraft", "SaveCharacterDraftInput",
                new { id, stepId = "knacks", state = state.ToJsonString() }));
        }

        var swap = (Trade, Entries(emberEye));
        foreach (var locked in ((string, string)[])[(Drills, Entries(Saw, Sling)), ("create#home", Options("ditch"))])
        {
            Assert.Equal(
                "Earlier choices of a character do not change in this workflow. "
                + $"No step offers the choice '{locked.Item1}' for a swap, and no swap opens it.",
                await SaveAsync(swap, locked));
        }

        Assert.Null(await SaveAsync(swap));
        Assert.Null(Refusal(await MutateAsync(
            gameMaster, "completeCharacterWorkflow", "CompleteCharacterWorkflowInput", new { id })));

        var character = await ReadAsync(gameMaster, id);
        Assert.Equal(Entries(emberEye), ChoicesOf(character)[Trade]!.ToJsonString());
        var stats = JsonNode.Parse(character.GetProperty("calculation").GetProperty("stats").GetString()!)!;
        var entries = stats["entries"]!.AsArray().Select(entry => entry!["id"]!.GetValue<string>()).ToList();
        Assert.Contains(emberEye, entries);
        Assert.DoesNotContain(knotLore, entries);
    }

    [Fact]
    public async Task SeveralChoicesHaveTheRightsOfTheCharacter()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var otherPlayer = factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
        using var otherGameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Jon");
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        await otherGameMaster.CreateCampaignAsync("cinder-watch");
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaign);
        await CharacterOwnershipApiTests.JoinAsync(gameMaster, otherPlayer, campaign);
        var id = await FinishedAsync(player, campaign);
        object[] keen = [Change(Watchword, Options("keen"))];
        object[] steady = [Change(Watchword, Options("steady"))];

        Assert.Null(await ChangeAllAsync(player, id, keen));
        Assert.Null(await ChangeAllAsync(gameMaster, id, steady));
        foreach (var (other, code) in ((HttpClient, string)[])[(otherPlayer, "FORBIDDEN"), (otherGameMaster, "NOT_FOUND")])
        {
            Assert.Equal(code, await ErrorCodeOfChangeAsync(other, id, keen));
        }

        Assert.Null(Refusal(await MutateAsync(
            player, "startCharacterWorkflow", "StartCharacterWorkflowInput", new { id, workflowId = "level-up" })));
        Assert.Equal("Finish the open workflow of this character first.", await ChangeAllAsync(player, id, keen));
        Assert.Null(Refusal(await MutateAsync(
            player, "discardCharacterWorkflow", "DiscardCharacterWorkflowInput", new { id })));

        Assert.Null(Refusal(await MutateAsync(
            player, "changeCharacterStatus", "ChangeCharacterStatusInput", new { id, status = "RETIRED" })));
        Assert.NotNull(await ChangeAllAsync(player, id, keen));
        Assert.Null(Refusal(await MutateAsync(
            player, "changeCharacterStatus", "ChangeCharacterStatusInput", new { id, status = "ACTIVE" })));

        Assert.Null(Refusal(await MutateAsync(
            player, "removeCharacterFromCampaign", "RemoveCharacterFromCampaignInput", new { id })));
        Assert.Equal("NOT_FOUND", await ErrorCodeOfChangeAsync(gameMaster, id, keen));
        Assert.Equal(Options("steady"), ChoicesOf(await ReadAsync(player, id))[Watchword]!.ToJsonString());
        Assert.Null(await ChangeAllAsync(player, id, keen));
    }

    [Fact]
    public async Task RefusesWhatCreationRefusesAndStoresNothing()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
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
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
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
        await factory.ImportBookAsync("cinder-watch", "sample-book", new
        {
            id = pike,
            type = "tool",
            schemaVersion = 1,
            name = new { en = "Reed Pike", de = "Schilfspieß" },
            description = new { en = "Invented test text.", de = "Erfundener Testtext." },
            sources = new[] { new { source = "sample-book", page = 1 } },
            data = new { kind = "strike", die = "1d6", damageType = "pierce" },
        });
        using var gameMaster = await factory.CreateGameMasterAsync(isAdministrator, book);
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await gameMaster.CreateCampaignAsync("cinder-watch");
        await factory.JoinAsync(campaign, player);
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

    private const string ChangesMutation =
        "mutation($input: ChangeCharacterChoicesInput!) { changeCharacterChoices(input: $input) "
        + "{ character { id } errors { ... on Error { message } } } }";

    private static async Task<string?> ChangeAllAsync(HttpClient client, string id, object[] changes)
    {
        var result = await client.GraphQLAsync(ChangesMutation, new { input = new { id, changes } });

        return Refusal(result.GetProperty("data").GetProperty("changeCharacterChoices"));
    }

    private static object Change(string key, string? selection) => new { key, selection };

    private static JsonObject ChoicesOf(JsonElement character) =>
        JsonNode.Parse(character.GetProperty("state").GetString()!)!["choices"]!.AsObject();

    private static async Task<string?> ErrorCodeOfChangeAsync(HttpClient client, string id, object[] changes)
    {
        var result = await client.GraphQLAsync(ChangesMutation, new { input = new { id, changes } }, allowErrors: true);

        return result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString();
    }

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

    private static async Task<string> FinishedAsync(
        HttpClient client, string campaign, Dictionary<string, string>? further = null)
    {
        var started = await client.GraphQLAsync(
            "mutation($input: StartCharacterInput!) { startCharacter(input: $input) { character { id } } }",
            new { input = new { campaignId = campaign, workflowId = "create" } });
        var id = started.GetProperty("data").GetProperty("startCharacter").GetProperty("character").GetProperty("id").GetString()!;
        await CompleteAsync(client, id, further);

        return id;
    }

    private static async Task CompleteAsync(HttpClient client, string id, Dictionary<string, string>? further = null)
    {
        var result = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });
        var state = JsonNode.Parse(
            result.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!)!;
        state["entries"] = new JsonArray(new JsonObject { ["id"] = "cinder-watch:calling:warden" });
        state["choices"]![Drills] = JsonNode.Parse(Entries(Hook, Sling));
        state["choices"]![Watchword] = JsonNode.Parse(Options("steady"));
        state["choices"]!["create#home"] = JsonNode.Parse(Options("tower"));
        foreach (var (key, selection) in further ?? [])
        {
            state["choices"]![key] = JsonNode.Parse(selection);
        }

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
