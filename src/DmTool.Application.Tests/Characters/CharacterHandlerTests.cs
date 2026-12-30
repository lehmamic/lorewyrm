using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.DeleteCharacter;
using DmTool.Application.Characters.Commands.RestoreCharacter;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCharacter;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterHandlerTests
{
    private const string WorkflowPack =
        """
        {
          "entries": [
            { "id": "dnd-2024:class:fighter", "type": "class", "name": { "en": "Fighter" } },
            { "id": "dnd-2024:item:robe", "type": "item", "name": { "en": "Robe" } },
            { "id": "dnd-2024:feat:alert", "type": "feat", "name": { "en": "Alert" } }
          ],
          "values": { "str": { "label": { "en": "Strength" }, "default": 10 }, "ac": { "label": { "en": "Armour" } } },
          "workflows": [
            { "id": "creation", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" },
              { "id": "magic", "label": { "en": "Magic" }, "kind": "choices", "when": { "value": "level", "min": 5 } },
              { "id": "review", "label": { "en": "Review" }, "kind": "review" }
            ] },
            { "id": "level-up", "kind": "advance", "label": { "en": "Level up" }, "steps": [
              { "id": "points", "label": { "en": "Points" }, "kind": "values" }
            ] },
            { "id": "rest", "kind": "rest", "label": { "en": "Rest" }, "steps": [
              { "id": "heal", "label": { "en": "Heal" }, "kind": "text" }
            ] }
          ]
        }
        """;

    private const string Shop =
        """
        {"shop":{"entries":{"types":["item"]},"price":"cost","currencies":[{"key":"mk","label":{"en":"MK"},"value":1}],
          "budget":[{"currency":"mk","amount":5}]}}
        """;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly Campaign _campaign;

    public CharacterHandlerTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        var members = CampaignMembers.StartedBy(_gameMaster)
            .With(_player, CampaignRole.Player)
            .With(_otherPlayer, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(world, _gameMaster), members));
        _context.Has(Plugin("1.0.0", pack: WorkflowPack));
        _context.SignedIn = _player;
        Issues("[]");
        Answer(PluginOperation.DeriveStats, """{"values":{}}""");
        Answer(PluginOperation.DescribeRolls, "[]");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StartsAtTheNameStepWithTheStartLevelAndTheDefaults()
    {
        var character = await StartAsync();

        Assert.Equal(CharacterStatus.Draft, character.Status);
        Assert.Equal(("creation", "app.name"), (character.Draft!.WorkflowId, character.Draft.StepId));
        var state = ParseJson(character.Draft.State);
        Assert.Equal("dnd-2024", state.GetProperty("systemId").GetString());
        Assert.Equal(1, state.GetProperty("level").GetInt32());
        Assert.Equal("""{"str":10}""", state.GetProperty("values").GetRawText());
        Assert.Equal(_player, Assert.Single(_context.Characters.All).OwnerId);
    }

    [Theory]
    [InlineData("level-up", typeof(InvalidInputException))]
    [InlineData("unknown", typeof(ReferenceNotFoundException))]
    public async Task StartsOnlyWithACreationWorkflow(string workflow, Type exception) =>
        await Assert.ThrowsAsync(exception, () => StartAsync(workflow));

    [Fact]
    public async Task AStrangerCannotStartACharacter()
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => StartAsync());
    }

    [Fact]
    public async Task SavesAnIncompleteDraftAndReadsItBack()
    {
        var character = await StartAsync();

        await SaveAsync(character, "review", State(12), null);
        var loaded = await GetAsync(character);

        Assert.Equal("review", loaded.Draft!.StepId);
        Assert.Equal(12, ParseJson(loaded.Draft.State).GetProperty("values").GetProperty("str").GetInt32());
        Assert.Null(loaded.Name);
    }

    [Fact]
    public async Task RefusesAnUnknownStepAndAnInvalidOrForeignCharacter()
    {
        var character = await StartAsync();

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => SaveAsync(character, "points", State(12)));
        await Assert.ThrowsAsync<InvalidInputException>(() => SaveAsync(character, "class", "{"));
        await Assert.ThrowsAsync<InvalidInputException>(() => SaveAsync(character, "class", "{}"));
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            SaveAsync(character, "class", State(12).Replace("dnd-2024", "mausritter", StringComparison.Ordinal)));
        Assert.Equal("app.name", (await GetAsync(character)).Draft!.StepId);
    }

    [Fact]
    public async Task OnlyACreationHasTheNameStep()
    {
        var character = await StartAsync();
        await SaveAsync(character, "app.name", State(12));
        await SaveAsync(character, "review", State(12));
        await CompleteAsync(character);
        await StartWorkflowAsync(character, "level-up");

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => SaveAsync(character, "app.name", State(12)));
        Assert.Equal("points", (await GetAsync(character)).Draft!.StepId);
    }

    [Fact]
    public async Task RefusesALockedOptionAndKeepsTheStoredDraft()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:feat:surveyor", name: CompendiumEntryFactory.Text("Surveyor")));
        var character = await StartAsync();
        await SaveAsync(character, "review", State(12));
        var locked = State(14).Replace("[]", """[{"id":"dnd-2024:feat:surveyor"}]""", StringComparison.Ordinal);

        var exception = await Assert.ThrowsAsync<CharacterOptionLockedException>(() => SaveAsync(character, "class", locked));

        Assert.Equal(["Surveyor"], exception.Options);
        Assert.Equal(("review", State(12)), ((await GetAsync(character)).Draft!.StepId, (await GetAsync(character)).Draft!.State));
    }

    [Fact]
    public async Task RefusesToCompleteWithAnOptionThatWasLockedAfterSaving()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:feat:surveyor", name: CompendiumEntryFactory.Text("Surveyor")));
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        var character = await StartAsync();
        await SaveAsync(
            character,
            "review",
            State(14).Replace("[]", """[{"id":"dnd-2024:feat:surveyor"}]""", StringComparison.Ordinal));
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => CompleteAsync(character));

        Assert.Empty(ValidatedSteps("en"));
        Assert.NotNull((await GetAsync(character)).Draft);
    }

    [Fact]
    public async Task AnotherPlayerFindsNothing()
    {
        var character = await StartAsync();
        _context.SignedIn = _otherPlayer;

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SaveAsync(character, "class", State(12)));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => DeleteAsync(character));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CompleteAsync(character));
        Assert.Empty(await ListAsync());
    }

    [Fact]
    public async Task TheGameMasterSeesAndEditsEveryCharacter()
    {
        var character = await StartAsync();
        _context.SignedIn = _gameMaster;

        Assert.Equal(character.Id, Assert.Single(await ListAsync()).Id);
        Assert.True((await GetAsync(character)).ViewerCanEdit);
        await SaveAsync(character, "review", State(14));
    }

    [Fact]
    public async Task CompletingFailsWithTheIssuesOfThePluginAndKeepsTheDraft()
    {
        var character = await StartAsync();
        await SaveAsync(character, "review", State(12));
        Issues("""[{"code":"missing-class","message":"Choose a class."}]""");

        var exception = await Assert.ThrowsAsync<CharacterIncompleteException>(() => CompleteAsync(character));

        Assert.Equal("Choose a class.", exception.Message);
        Assert.NotNull((await GetAsync(character)).Draft);
    }

    [Fact]
    public async Task AnAbortingPluginLeavesTheDraftAsItWas()
    {
        var character = await StartAsync();
        var saved = await SaveAsync(character, "review", State(12));
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.ValidateStep, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns<JsonElement>(_ => throw new RuleEngineException(
                RuleEngineFailure.Timeout,
                new RulePluginScript("dnd-2024", "1.0.0", "1.0", ""),
                PluginOperation.ValidateStep,
                "exceeded the time limit."));

        await Assert.ThrowsAsync<RuleEngineException>(() => CompleteAsync(character));

        var kept = await GetAsync(character);
        Assert.Equal(CharacterStatus.Draft, kept.Status);
        Assert.Equal(saved.Draft, kept.Draft);
        Assert.Equal(saved.State, kept.State);
    }

    [Fact]
    public async Task CompletingChecksOnlyTheStepsThatApply()
    {
        var character = await StartAsync();
        await SaveAsync(character, "review", State(12));

        var completed = await CompleteAsync(character, "de");

        Assert.Equal(CharacterStatus.Active, completed.Status);
        Assert.Null(completed.Draft);
        Assert.Equal(["class", "review"], ValidatedSteps("de"));
    }

    [Fact]
    public async Task ALevelUpRaisesTheLevelInTheDraftOnly()
    {
        var character = await ReadyAsync();

        var started = await StartWorkflowAsync(character, "level-up");

        Assert.Equal(2, ParseJson(started.Draft!.State).GetProperty("level").GetInt32());
        Assert.Equal(1, ParseJson(started.State!).GetProperty("level").GetInt32());
        Assert.Equal(CharacterStatus.Active, started.Status);
    }

    [Fact]
    public async Task ARestKeepsTheLevel()
    {
        var started = await StartWorkflowAsync(await ReadyAsync(), "rest");

        Assert.Equal(1, ParseJson(started.Draft!.State).GetProperty("level").GetInt32());
    }

    [Fact]
    public async Task ARepeatedWorkflowStartsWithoutItsLastChoicesAndKeepsThePickedEntries()
    {
        var character = await StartWorkflowAsync(await ReadyAsync(), "rest");
        var rested = State(12).Replace(
            "\"choices\":{}",
            """
            "choices":{"rest#length":{"options":["short"]},"rest#find":{"entries":["dnd-2024:item:robe"]},"dnd-2024:class:fighter#skills":{}}
            """,
            StringComparison.Ordinal);
        await SaveAsync(character, "heal", rested);
        await CompleteAsync(character);

        var again = ParseJson((await StartWorkflowAsync(character, "rest")).Draft!.State);

        Assert.Equal(
            ["dnd-2024:class:fighter#skills"],
            again.GetProperty("choices").EnumerateObject().Select(choice => choice.Name));
        Assert.Equal("""[{"id":"dnd-2024:item:robe"}]""", again.GetProperty("entries").GetRawText());
    }

    [Fact]
    public async Task ARepeatedLevelUpKeepsTheChoicesOfEachEarlierOne()
    {
        var character = await ReadyAsync();
        await LevelUpAsync(character, "str");
        await LevelUpAsync(character, "dex");

        var third = ParseJson((await StartWorkflowAsync(character, "level-up")).Draft!.State);

        Assert.Equal(4, third.GetProperty("level").GetInt32());
        Assert.Equal(
            """{"level-up@2#bonus":{"assign":{"str":1},"options":["str"]},"level-up@3#bonus":{"assign":{"dex":1},"options":["dex"]}}""",
            third.GetProperty("choices").GetRawText());
        Assert.Equal("[]", third.GetProperty("entries").GetRawText());
    }

    [Fact]
    public async Task EntriesPickedInALevelUpStayWithTheCharacterAndInTheirChoice()
    {
        var character = await ReadyAsync();
        var state = JsonNode.Parse((await StartWorkflowAsync(character, "level-up")).Draft!.State)!;
        state["choices"]!["level-up#talent"] = JsonNode.Parse("""{"entries":["dnd-2024:feat:alert"]}""");
        await SaveAsync(character, "points", state.ToJsonString());
        await CompleteAsync(character);

        var next = ParseJson((await StartWorkflowAsync(character, "level-up")).Draft!.State);

        Assert.Equal("""[{"id":"dnd-2024:feat:alert"}]""", next.GetProperty("entries").GetRawText());
        Assert.Equal("""{"level-up@2#talent":{"entries":["dnd-2024:feat:alert"]}}""", next.GetProperty("choices").GetRawText());
    }

    [Theory]
    [InlineData(3)]
    [InlineData(1)]
    [InlineData(0)]
    public async Task ALevelUpWithAShopRaisesAndGivesBackAnEarlierPurchase(int quantity)
    {
        Answer(PluginOperation.Options, Shop);
        var character = await ShopperAsync();

        await SaveAsync(character, "points", await LevelUpWithAsync(character, [.. Robes(quantity), Fighter()]));
        var finished = await CompleteAsync(character);

        var entries = JsonNode.Parse(finished.State!)!["entries"];
        Assert.True(JsonNode.DeepEquals(new JsonArray([.. Robes(quantity), Fighter()]), entries), finished.State);
    }

    [Fact]
    public async Task ALevelUpWithoutAShopRefusesAChangedPurchaseWhenItIsFinished()
    {
        Answer(PluginOperation.Options, Shop);
        var character = await ShopperAsync();
        Answer(PluginOperation.Options, "{}");
        await SaveAsync(character, "points", await LevelUpWithAsync(character, [.. Robes(3), Fighter()]));

        var refused = await Assert.ThrowsAsync<CharacterIncompleteException>(() => CompleteAsync(character));

        Assert.Equal(["Purchases change only where there is a shop, keep them as they were."], refused.Messages);
    }

    [Fact]
    public async Task OtherEarlierEntriesStayInALevelUpWithAShop()
    {
        Answer(PluginOperation.Options, Shop);
        var character = await ShopperAsync();
        var without = await LevelUpWithAsync(character, Robes(2));

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => SaveAsync(character, "points", without));

        Assert.Equal("Earlier options of a character stay in this workflow.", refused.Message);
    }

    [Fact]
    public async Task OtherWorkflowsNeedAReadyCharacterAndAreNoCreation()
    {
        var draft = await StartAsync();
        await Assert.ThrowsAsync<DomainException>(() => StartWorkflowAsync(draft, "level-up"));

        var ready = await ReadyAsync();
        await Assert.ThrowsAsync<InvalidInputException>(() => StartWorkflowAsync(ready, "creation"));
    }

    [Fact]
    public async Task DeletesAndRestores()
    {
        var character = await StartAsync();

        await DeleteAsync(character);
        Assert.Empty(await ListAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character));

        await new RestoreCharacterCommandHandler(
                _context.Characters, _context.Articles, _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new RestoreCharacterCommand(CharacterId.From(character.Id)), Token);
        Assert.Single(await ListAsync());
    }

    private static string State(int strength) =>
        $$$"""{"systemId":"dnd-2024","level":1,"values":{"str":{{{strength}}}},"choices":{},"entries":[]}""";

    private void Issues(string issues) => Answer(PluginOperation.ValidateStep, issues);

    private void Answer(string operation, string result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(ParseJson(result));

    private string[] ValidatedSteps(string locale) =>
    [
        .. _engine.ReceivedCalls()
            .Where(call => (string)call.GetArguments()[2]! == PluginOperation.ValidateStep && (string)call.GetArguments()[5]! == locale)
            .Select(call => ((JsonElement)call.GetArguments()[3]!).GetProperty("step").GetString()!),
    ];

    private async Task<CharacterResponse> ReadyAsync()
    {
        var character = await StartAsync();
        await SaveAsync(character, "review", State(12));
        return await CompleteAsync(character);
    }

    // Has a fighter and two bought robes, and may shop in the creation and in the level up
    private async Task<CharacterResponse> ShopperAsync()
    {
        _context.Has(Plugin("1.0.1", pack: WorkflowPack
            .Replace("\"select-entry\"", "\"equipment\"", StringComparison.Ordinal)
            .Replace("\"values\" }", "\"equipment\" }", StringComparison.Ordinal)
            .Replace("\"en\": \"Robe\" }", "\"en\": \"Robe\" }, \"data\": { \"cost\": { \"amount\": 1, \"currency\": \"mk\" } }", StringComparison.Ordinal)));
        var character = await StartAsync();
        var state = JsonNode.Parse(State(12))!;
        state["entries"] = new JsonArray([.. Robes(2), Fighter()]);
        await SaveAsync(character, "review", state.ToJsonString());
        return await CompleteAsync(character);
    }

    private async Task<string> LevelUpWithAsync(CharacterResponse character, params JsonNode[] entries)
    {
        var state = JsonNode.Parse((await StartWorkflowAsync(character, "level-up")).Draft!.State)!;
        state["entries"] = new JsonArray(entries);
        return state.ToJsonString();
    }

    private static JsonNode Fighter() => new JsonObject { ["id"] = "dnd-2024:class:fighter" };

    private static JsonNode[] Robes(int quantity) => quantity == 0
        ? []
        : [new JsonObject { ["id"] = "dnd-2024:item:robe", ["as"] = "purchased", ["quantity"] = quantity }];

    private async Task LevelUpAsync(CharacterResponse character, string target)
    {
        var state = JsonNode.Parse((await StartWorkflowAsync(character, "level-up")).Draft!.State)!;
        state["choices"]!["level-up#bonus"] = JsonNode.Parse($$"""{"assign":{"{{target}}":1},"options":["{{target}}"]}""");
        await SaveAsync(character, "points", state.ToJsonString());
        await CompleteAsync(character);
    }

    private async Task<CharacterResponse> StartAsync(string workflow = "creation") =>
        await new StartCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterRules, _context.CharacterResponses, _context.CurrentUser, _context.Policy, _context.Clock)
            .Handle(new StartCharacterCommand(_campaign.Id, workflow), Token);

    private async Task<CharacterResponse> SaveAsync(
        CharacterResponse character, string step, string state, string? name = "Mira") =>
        await new SaveCharacterDraftCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.EntryReplacementCatalog, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new SaveCharacterDraftCommand(CharacterId.From(character.Id), step, state, name), Token);

    private async Task<CharacterResponse> StartWorkflowAsync(CharacterResponse character, string workflow) =>
        await new StartCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new StartCharacterWorkflowCommand(CharacterId.From(character.Id), workflow), Token);

    private async Task<CharacterResponse> CompleteAsync(CharacterResponse character, string locale = "en") =>
        await new CompleteCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(CharacterId.From(character.Id), locale), Token);

    private async Task<CharacterId> DeleteAsync(CharacterResponse character) =>
        await new DeleteCharacterCommandHandler(_context.Characters, _context.CharacterAccess, _context.CharacterSecrets, _context.Policy, _context.Clock)
            .Handle(new DeleteCharacterCommand(CharacterId.From(character.Id)), Token);

    private async Task<CharacterResponse> GetAsync(CharacterResponse character) =>
        await new GetCharacterQueryHandler(_context.CharacterLoader(_engine), _context.CharacterResponses, _context.Policy)
            .Handle(new GetCharacterQuery(CharacterId.From(character.Id)), Token);

    private async Task<IReadOnlyList<CharacterResponse>> ListAsync() =>
        await new ListCampaignCharactersQueryHandler(
                _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy)
            .Handle(new ListCampaignCharactersQuery(_campaign.Id), Token);
}
