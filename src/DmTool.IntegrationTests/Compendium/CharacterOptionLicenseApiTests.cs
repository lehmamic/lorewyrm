using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.RulePlugins;
using static DmTool.IntegrationTests.Compendium.CharacterOptionsFixture;

namespace DmTool.IntegrationTests.Compendium;

public sealed class CharacterOptionLicenseApiTests(CharacterOptionsFixture fixture) : IClassFixture<CharacterOptionsFixture>
{
    private const string Skills =
        """
        {"dnd-2024:class:fighter#skills":{"entries":["dnd-2024:skill:history","dnd-2024:skill:perception"]},
         "dnd-2024:class:fighter#weapon-mastery-1":{"entries":["dnd-2024:weapon:flail","dnd-2024:weapon:greatsword","dnd-2024:weapon:javelin"]},"dnd-2024:class:fighter#equipment":{"options":["b"]},"dnd-2024:feature:fighter-fighting-style#fighting-style":{"entries":["dnd-2024:feat:archery"]},
         "create#alignment":{"options":["neutral"]},"create#ability-method":{"options":["standard-array"]},"create#standard-array":{"assign":{"str":15,"dex":14,"con":13,"int":8,"wis":10,"cha":12}},"create#languages":{"entries":["dnd-2024:language:elvish","dnd-2024:language:giant"]}}
        """;

    private const string WearsBookArmor =
        $$$$"""{"inventory":{"mail":{"entry":"{{{{BookArmor}}}}","quantity":1,"equipped":true}}}""";

    private static readonly string WithBookBackground = WithBackground(BookBackground);

    private static readonly string WithOpenBackground = WithBackground(OpenBackground);

    private static readonly string OnlyOpen = State(
        $$"""[{"id":"dnd-2024:class:fighter"},{"id":"{{SrdSpecies}}"}]""", Skills);

    private ApiFactory Api => fixture.Api;

    [Fact]
    public async Task WithoutTheBookAndWithoutACampaignItsOptionIsRefusedAndTheDraftStaysAsItWas()
    {
        using var player = NewUser();
        var id = await StartOwnAsync(player);
        Assert.Null(await SaveAsync(player, id, OnlyOpen));

        AssertRefused(await SaveAsync(player, id, WithBookBackground), "Reed Cutter");

        Assert.Equal(OnlyOpen, await StoredDraftAsync(player, id));
    }

    [Fact]
    public async Task TheOwnerOfABookUsesItWithoutACampaignUntilItIsRevoked()
    {
        using var owner = NewUser();
        await Api.AssignBookAsync(owner, BookClient.SampleBook);
        var id = await StartOwnAsync(owner);

        Assert.Null(await SaveAsync(owner, id, WithBookBackground));
        Assert.Null(await CompleteAsync(owner, id));
        Assert.Equal(9, await StoredValueAsync(owner, id, "initiative"));

        await Api.RevokeBookAsync(owner, BookClient.SampleBook);

        Assert.Equal([("Reed Cutter", "Sample Handbook", true)], await LockedAsync(owner, id));
        AssertRefused(await StartWorkflowAsync(owner, id, "level-up"), "Reed Cutter");
    }

    [Fact]
    public async Task AGameMasterWithoutTheBookOfAPlayerSeesTheOptionLockedAndTheStoredValues()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);
        await Api.AssignBookAsync(player, BookClient.SampleBook);
        var id = await StartInAsync(player, campaignId);

        Assert.Null(await SaveAsync(player, id, WithBookBackground));
        Assert.Null(await CompleteAsync(player, id));

        Assert.Empty(await LockedAsync(player, id));
        Assert.Equal([("Reed Cutter", "Sample Handbook", true)], await LockedAsync(gameMaster, id));
        Assert.Equal(9, await StoredValueAsync(gameMaster, id, "initiative"));

        await Api.AssignBookAsync(gameMaster, BookClient.SampleBook);

        Assert.Equal([("Reed Cutter", "Sample Handbook", true)], await LockedAsync(gameMaster, id));
        Assert.Equal(9, await StoredValueAsync(gameMaster, id, "initiative"));
    }

    [Fact]
    public async Task InACampaignWithoutTheBookTheOptionIsRefused()
    {
        using var gameMaster = NewUser();
        var id = await StartInAsync(gameMaster, await gameMaster.CreateCampaignAsync());

        AssertRefused(await SaveAsync(gameMaster, id, WithBookBackground), "Reed Cutter");
    }

    [Theory]
    [InlineData("""[{"id":"dnd-2024:class:fighter","children":[{"id":"dnd-2024:feat:marsh-sense"}]}]""", "{}")]
    [InlineData("""[{"id":"dnd-2024:class:fighter"}]""", """{"dnd-2024:class:fighter#skills":{"entries":["dnd-2024:feat:marsh-sense"]}}""")]
    [InlineData("""[{"id":"dnd-2024:class:fighter"}]""", """{"dnd-2024:feat:marsh-sense#size":{"options":["small"]}}""")]
    public async Task ALockedOptionInsideAnotherOneIsRefused(string entries, string choices)
    {
        using var owner = NewUser();
        var id = await StartOwnAsync(owner);

        AssertRefused(await SaveAsync(owner, id, State(entries, choices)), "Marsh Sense");
    }

    [Fact]
    public async Task WithTheUnlockedBookTheCharacterIsSavedCompletedAndCalculatedWithTheCompendium()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, BookClient.SampleBook);
        await Api.JoinAsync(campaignId, player);
        var id = await StartInAsync(player, campaignId);

        Assert.Null(await SaveAsync(player, id, WithBookBackground));
        Assert.Null(await CompleteAsync(player, id));

        var rolls = await player.CallToolAsync(
            "describe_character_rolls",
            new { campaignId = BookClient.ToGuid(campaignId), character = JsonDocument.Parse(WithBookBackground).RootElement });
        int Modifier(string roll) =>
            rolls.EnumerateArray().Single(candidate => candidate.GetProperty("id").GetString() == roll).GetProperty("modifier").GetInt32();
        Assert.Equal((9, 2), (Modifier("initiative"), Modifier("skill-survival")));
    }

    [Fact]
    public async Task ABookRevokedAfterSavingStopsTheCompletion()
    {
        using var gameMaster = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, BookClient.SampleBook);
        var id = await StartInAsync(gameMaster, campaignId);
        Assert.Null(await SaveAsync(gameMaster, id, WithBookBackground));

        await Api.RevokeBookAsync(gameMaster, BookClient.SampleBook);

        AssertRefused(await CompleteAsync(gameMaster, id), "Reed Cutter");
        Assert.Equal(WithBookBackground, await StoredDraftAsync(gameMaster, id));
    }

    private static string WithBackground(string background) => State(
        $$"""[{"id":"dnd-2024:class:fighter"},{"id":"{{SrdSpecies}}"},{"id":"{{background}}"}]""", Skills);

    private static string State(string entries, string choices) =>
        $$$"""
        {"systemId":"dnd-2024","level":1,"values":{"str":15,"dex":14,"con":13,"int":8,"wis":10,"cha":12},"choices":{{{choices}}},"entries":{{{entries}}}}
        """;

    private static void AssertRefused(string? message, string option)
    {
        Assert.NotNull(message);
        Assert.Contains("not available", message, StringComparison.Ordinal);
        Assert.Contains(option, message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("revoked")]
    [InlineData("switched off")]
    [InlineData("moved to a campaign without it")]
    public async Task ACharacterStaysPlayableWhenItsBookIsLost(string way)
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, BookClient.SampleBook);
        await Api.JoinAsync(campaignId, player);
        var id = await StartInAsync(player, campaignId);
        Assert.Null(await SaveAsync(player, id, WithBookBackground));
        Assert.Null(await CompleteAsync(player, id));
        Assert.Empty(await LockedAsync(player, id));

        await LoseAsync(way, gameMaster, player, campaignId, id);

        Assert.Equal([("Reed Cutter", "Sample Handbook", true)], await LockedAsync(player, id));
        Assert.Equal(9, await StoredValueAsync(player, id, "initiative"));
        Assert.Null(await PatchAsync(player, id, """{"used":{"hitPoints":4},"notes":"Hurt"}"""));
        Assert.NotNull(await PatchAsync(player, id, """{"overrides":{"armorClass":20}}"""));
        Assert.Equal(9, await StoredValueAsync(player, id, "initiative"));
        AssertRefused(await StartWorkflowAsync(player, id, "level-up"), "Reed Cutter");

        await Api.AssignBookAsync(gameMaster, BookClient.SampleBook);
        await player.GraphQLAsync(
            "mutation($input: AssignCharacterInput!) { assignCharacter(input: $input) { character { id } } }",
            new { input = new { id, campaignId } });
        await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, BookClient.SampleBook);

        Assert.Empty(await LockedAsync(player, id));
        Assert.Null(await StartWorkflowAsync(player, id, "level-up"));
    }

    [Fact]
    public async Task ReplacingTheLockedOptionOpensTheLevelUp()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var (id, campaignId) = await FinishedAsync(gameMaster, player, WithBookBackground);
        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, BookClient.SampleBook);

        Assert.Null(await StartWorkflowAsync(player, id, "change-choices"));
        Assert.Null(await SaveAsync(player, id, WithOpenBackground));
        Assert.Null(await CompleteAsync(player, id));

        Assert.Empty(await LockedAsync(player, id));
        Assert.Equal(2, await StoredValueAsync(player, id, "initiative"));
        Assert.Null(await StartWorkflowAsync(player, id, "level-up"));
    }

    [Fact]
    public async Task ChangingTheChoicesIsRefusedWhileTheLockedOptionStaysOrNothingReplacesIt()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var (id, campaignId) = await FinishedAsync(gameMaster, player, WithBookBackground);
        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, BookClient.SampleBook);

        Assert.Null(await StartWorkflowAsync(player, id, "change-choices"));
        AssertRefused(await CompleteAsync(player, id), "Reed Cutter");
        Assert.Null(await SaveAsync(player, id, OnlyOpen));
        Assert.Contains("background", await CompleteAsync(player, id), StringComparison.OrdinalIgnoreCase);
        Assert.Equal([("Reed Cutter", "Sample Handbook", true)], await LockedAsync(player, id));
    }

    [Fact]
    public async Task LockedArmorKeepsItsArmorClassAndLocksTheLevelUpUntilItIsRemoved()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var (id, campaignId) = await FinishedAsync(gameMaster, player, WithOpenBackground);
        Assert.Null(await PatchAsync(player, id, WearsBookArmor));
        Assert.Equal(17, await StoredValueAsync(player, id, "armorClass"));
        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, BookClient.SampleBook);

        Assert.Equal([("Reed Mail", "Sample Handbook", false)], await LockedAsync(player, id));
        AssertRefused(await StartWorkflowAsync(player, id, "level-up"), "Reed Mail");
        Assert.Equal(17, await StoredValueAsync(player, id, "armorClass"));

        Assert.Null(await PatchAsync(player, id, """{"inventory":{"mail":null}}"""));
        Assert.Equal(12, await StoredValueAsync(player, id, "armorClass"));
        Assert.Null(await StartWorkflowAsync(player, id, "level-up"));
    }

    [Fact]
    public async Task ALockedGrantedEntryDoesNotBlockTheLevelUp()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var (id, campaignId) = await FinishedAsync(gameMaster, player, WithBackground(OpenBackgroundWithBookFeat));
        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, BookClient.SampleBook);

        Assert.Equal([("Marsh Sense", "Sample Handbook", false)], await LockedAsync(player, id));
        Assert.Null(await StartWorkflowAsync(player, id, "level-up"));
    }

    [Fact]
    public async Task AGrantedEntryAPackUpdateRemovesFreezesNothing()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var (id, _) = await FinishedAsync(gameMaster, player, WithBackground(OpenBackgroundWithRetiredFeat));
        Assert.Contains(RetiredFeat, await StoredStatsAsync(player, id), StringComparison.Ordinal);

        await fixture.RetireFeatAsync();

        Assert.Empty(await LockedAsync(player, id));
        Assert.Null(ErrorOf(await MutateAsync(player, "refreshCharacterCalculation", new { id })));
        Assert.DoesNotContain(RetiredFeat, await StoredStatsAsync(player, id), StringComparison.Ordinal);
    }

    [Fact]
    public async Task AnAdministratorPutsOnlyUnlockedContentIntoTheCharacterOfAPlayer()
    {
        using var administrator = Api.CreateAdministratorClient();
        using var player = NewUser();
        var campaignId = await administrator.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);
        var own = await FinishedInAsync(administrator, campaignId);
        var ofPlayer = await FinishedInAsync(player, campaignId);

        Assert.Null(await PatchAsync(administrator, own, WearsBookArmor));
        Assert.Empty(await LockedAsync(administrator, own));
        AssertRefused(await PatchAsync(administrator, ofPlayer, WearsBookArmor), "Reed Mail");

        await administrator.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, BookClient.SampleBook);

        Assert.Null(await PatchAsync(administrator, ofPlayer, WearsBookArmor));
        Assert.Empty(await LockedAsync(player, ofPlayer));
    }

    [Theory]
    [MemberData(nameof(BookClient.GameMastersAndCharacters), MemberType = typeof(BookClient))]
    public async Task OnlyAnOwnCharacterTakesALockedEntryIntoADraftAndALevelUp(bool isAdministrator, string whose)
    {
        using var gameMaster = await Api.CreateGameMasterAsync(isAdministrator, BookClient.SampleBook);
        using var player = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);
        var isLockedOut = whose != "own";
        var id = await BookClient.StartCharacterAsync(gameMaster, player, campaignId, whose);
        Task Switch(string mutation) => gameMaster.SwitchCampaignBookAsync(mutation, campaignId, BookClient.SampleBook);

        async Task AssertNeedsTheUnlockAsync(Func<Task<string?>> change, string option)
        {
            if (isLockedOut)
            {
                await Switch("lockCampaignBook");
                var stored = await StoredCharacterAsync(gameMaster, id);
                AssertRefused(await change(), option);
                Assert.Equal(stored, await StoredCharacterAsync(gameMaster, id));
                await Switch("unlockCampaignBook");
            }

            Assert.Null(await change());
        }

        Assert.Null(await SaveAsync(gameMaster, id, WithOpenBackground));

        await AssertNeedsTheUnlockAsync(() => SaveAsync(gameMaster, id, WithBookBackground), "Reed Cutter");
        await AssertNeedsTheUnlockAsync(() => CompleteAsync(gameMaster, id), "Reed Cutter");
        await AssertNeedsTheUnlockAsync(() => StartWorkflowAsync(gameMaster, id, "level-up"), "Reed Cutter");

        var levelUp = JsonNode.Parse(await DraftStateAsync(gameMaster, id))!;
        levelUp["choices"]!["level-up#extra"] = new JsonObject { ["entries"] = new JsonArray(BookFeat) };
        await AssertNeedsTheUnlockAsync(() => SaveAsync(gameMaster, id, levelUp.ToJsonString()), "Marsh Sense");
    }

    [Theory]
    [MemberData(nameof(BookClient.GameMastersAndCharacters), MemberType = typeof(BookClient))]
    public async Task OnlyAnOwnCharacterTakesALockedItemIntoItsInventory(bool isAdministrator, string whose)
    {
        using var gameMaster = await Api.CreateGameMasterAsync(isAdministrator, BookClient.SampleBook);
        using var player = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);
        var id = await BookClient.StartCharacterAsync(gameMaster, player, campaignId, whose);
        Assert.Null(await SaveAsync(gameMaster, id, WithOpenBackground));
        Assert.Null(await CompleteAsync(gameMaster, id));

        if (whose != "own")
        {
            var stored = await StoredCharacterAsync(gameMaster, id);
            AssertRefused(await PatchAsync(gameMaster, id, WearsBookArmor), "Reed Mail");
            Assert.Equal(stored, await StoredCharacterAsync(gameMaster, id));
            await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, BookClient.SampleBook);
        }

        Assert.Null(await PatchAsync(gameMaster, id, WearsBookArmor));
        Assert.Equal(17, await StoredValueAsync(gameMaster, id, "armorClass"));
    }

    [Fact]
    public async Task AHandedOverCharacterUsesTheBooksOfItsNewOwner()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        var playerId = await CharacterOwnershipApiTests.JoinAsync(gameMaster, player, campaignId);
        await Api.AssignBookAsync(player, BookClient.SampleBook);
        var id = await BookClient.StartCharacterAsync(gameMaster, player, campaignId, "without an owner");
        Assert.Null(await SaveAsync(gameMaster, id, WithOpenBackground));
        Assert.Null(await CompleteAsync(gameMaster, id));
        AssertRefused(await PatchAsync(gameMaster, id, WearsBookArmor), "Reed Mail");

        Assert.Null(ErrorOf(await MutateAsync(gameMaster, "changeCharacterOwner", new { id, ownerId = playerId })));

        Assert.Null(await PatchAsync(player, id, WearsBookArmor));
        Assert.Empty(await LockedAsync(player, id));
        Assert.Equal([("Reed Mail", "Sample Handbook", false)], await LockedAsync(gameMaster, id));
        Assert.Equal(17, await StoredValueAsync(gameMaster, id, "armorClass"));
    }

    [Theory]
    [InlineData("SRD only", false)]
    [InlineData("own book without a campaign", true)]
    [InlineData("own book in a campaign", true)]
    [InlineData("book of the campaign", true)]
    [InlineData("locked book", false)]
    public async Task TheTextsOfAnEntryAndItsFixedOptionsLeaveTheServerOnlyFromAnOpenBook(string access, bool isOpen)
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await CampaignForAsync(access, gameMaster, player);

        var answer = (await player.GraphQLAsync(
            """
            query($campaignId: ID, $ids: [String!]!) {
              compendiumEntries(systemId: "dnd-2024", campaignId: $campaignId, includeOwnBooks: true, types: ["feat"], first: 50) {
                nodes { id summary description choices grants }
              }
              compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: true) { id summary description choices grants }
            }
            """,
            new { campaignId, ids = new[] { BookLore, OpenLore } })).GetRawText();

        string[] texts = ["entry summary", "entry description", "option summary", "option description", "granted summary", "granted description"];
        Assert.All(texts, text => Assert.Contains($"Public {text}.", answer, StringComparison.Ordinal));
        if (isOpen)
        {
            Assert.All(texts, text => Assert.Contains($"Sealed {text}.", answer, StringComparison.Ordinal));
        }
        else
        {
            Assert.DoesNotContain("Sealed", answer, StringComparison.Ordinal);
        }
    }

    private async Task<string?> CampaignForAsync(string access, HttpClient gameMaster, HttpClient player)
    {
        if (access is "SRD only" or "own book without a campaign")
        {
            if (access != "SRD only")
            {
                await Api.AssignBookAsync(player, BookClient.SampleBook);
            }

            return null;
        }

        var campaignId = access is "own book in a campaign"
            ? await gameMaster.CreateCampaignAsync()
            : await Api.CreateCampaignWithBooksAsync(gameMaster, BookClient.SampleBook);
        await Api.JoinAsync(campaignId, player);
        if (access == "own book in a campaign")
        {
            await Api.AssignBookAsync(player, BookClient.SampleBook);
        }

        if (access == "locked book")
        {
            await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, BookClient.SampleBook);
        }

        return campaignId;
    }

    private static async Task<string> FinishedInAsync(HttpClient client, string campaignId)
    {
        var id = await StartInAsync(client, campaignId);
        Assert.Null(await SaveAsync(client, id, WithOpenBackground));
        Assert.Null(await CompleteAsync(client, id));
        return id;
    }

    private async Task<(string Id, string CampaignId)> FinishedAsync(
        HttpClient gameMaster, HttpClient player, string state)
    {
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, BookClient.SampleBook);
        await Api.JoinAsync(campaignId, player);
        var id = await StartInAsync(player, campaignId);
        Assert.Null(await SaveAsync(player, id, state));
        Assert.Null(await CompleteAsync(player, id));
        return (id, campaignId);
    }

    private async Task LoseAsync(
        string way, HttpClient gameMaster, HttpClient player, string campaignId, string id)
    {
        switch (way)
        {
            case "revoked":
                await Api.RevokeBookAsync(gameMaster, BookClient.SampleBook);
                break;
            case "switched off":
                await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, BookClient.SampleBook);
                break;
            default:
                Assert.Null(ErrorOf(await MutateAsync(
                    player, "assignCharacter", new { id, campaignId = await player.CreateCampaignAsync() })));
                break;
        }
    }

    private static async Task<(string, string, bool)[]> LockedAsync(HttpClient client, string id) =>
    [
        .. (await client.GraphQLAsync(
                "query($id: ID!) { character(id: $id) { lockedOptions { entryId name books isChosen } } }", new { id }))
            .GetProperty("data").GetProperty("character").GetProperty("lockedOptions").EnumerateArray()
            .Select(option => (
                option.GetProperty("name").GetString()!,
                option.GetProperty("books")[0].GetString()!,
                option.GetProperty("isChosen").GetBoolean())),
    ];

    private static async Task<int> StoredValueAsync(HttpClient client, string id, string value)
    {
        using var stats = JsonDocument.Parse(await StoredStatsAsync(client, id));
        return stats.RootElement.GetProperty("values").GetProperty(value).GetInt32();
    }

    private static async Task<string> StoredStatsAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { calculation { stats rolls(locale: \"de\") } } }", new { id });
        var calculation = result.GetProperty("data").GetProperty("character").GetProperty("calculation");
        Assert.DoesNotContain("Erfundener", calculation.ToString(), StringComparison.Ordinal);

        return calculation.GetProperty("stats").GetString()!;
    }

    private static async Task<string?> PatchAsync(HttpClient client, string id, string patch) =>
        ErrorOf(await MutateAsync(client, "changeCharacterPlay", new { id, patch }));

    private static async Task<string?> StartWorkflowAsync(HttpClient client, string id, string workflowId) =>
        ErrorOf(await MutateAsync(client, "startCharacterWorkflow", new { id, workflowId }));

    private static Task<string> StartOwnAsync(HttpClient client) =>
        StartAsync(client, "startOwnCharacter", new { ruleSystemId = "dnd-2024" });

    private static Task<string> StartInAsync(HttpClient client, string campaignId) =>
        StartAsync(client, "startCharacter", new { campaignId, workflowId = "create" });

    private static async Task<string> StartAsync(HttpClient client, string mutation, object input)
    {
        var payload = await MutateAsync(client, mutation, input);
        return payload.GetProperty("character").GetProperty("id").GetString()!;
    }

    private static async Task<string?> SaveAsync(HttpClient client, string id, string state) =>
        ErrorOf(await MutateAsync(client, "saveCharacterDraft", new { id, stepId = "review", state, name = "Mira" }));

    private static async Task<string?> CompleteAsync(HttpClient client, string id) =>
        ErrorOf(await MutateAsync(client, "completeCharacterWorkflow", new { id, locale = "en" }));

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input)
    {
        var type = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await client.GraphQLAsync(
            $$"""mutation($input: {{type}}!) { {{mutation}}(input: $input) { character { id } errors { ... on Error { message } } } }""",
            new { input });
        return result.GetProperty("data").GetProperty(mutation);
    }

    private static string? ErrorOf(JsonElement payload) =>
        payload.GetProperty("errors") is { ValueKind: JsonValueKind.Array } errors
            ? errors[0].GetProperty("message").GetString()
            : null;

    private static async Task<string?> StoredDraftAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id }))
        .GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString();

    private static async Task<string> StoredCharacterAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { state play draft { workflowId state } calculation { stats } } }", new { id }))
        .GetProperty("data").GetProperty("character").ToString();

    private static async Task<string> DraftStateAsync(HttpClient client, string id) => (await StoredDraftAsync(client, id))!;

    private HttpClient NewUser() => Api.CreateClientFor(Guid.NewGuid().ToString("N"));
}
