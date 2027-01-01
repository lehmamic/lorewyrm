using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterPlay;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.DiscardCharacterWorkflow;
using DmTool.Application.Characters.Commands.RefreshCharacterCalculation;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Application.Characters.Commands.StartNpcCharacter;
using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Application.Characters.Queries.ListLockedOptions;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    private const string Surveyor = "dnd-2024:background:surveyor";
    private const string Sense = "dnd-2024:feature:marsh-sense";
    private const string BookArmor = "dnd-2024:armor:reed-mail";
    private const string Robe = "dnd-2024:item:robe";
    private const string Stats = """{"values":{"ac":12},"inventory":{"robe":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":false}}}""";

    private const string SplitRobe =
        """
        {"inventory":{
          "robe":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":true},
          "second":{"entry":"dnd-2024:item:robe","quantity":2,"equipped":false}
        }}
        """;

    private const string WorkflowPack =
        """
        {
          "entries": [
            { "id": "dnd-2024:class:fighter", "type": "class", "name": { "en": "Fighter" } },
            { "id": "dnd-2024:rule:prone", "type": "rule", "name": { "en": "Prone" } },
            { "id": "dnd-2024:item:robe", "type": "item", "name": { "en": "Robe" } }
          ],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] },
            { "id": "level-up", "kind": "advance", "label": { "en": "Level up" },
              "when": { "not": { "value": "level", "min": 3 } }, "steps": [
              { "id": "points", "label": { "en": "Points" }, "kind": "choices" }
            ] },
            { "id": "change", "kind": "custom", "label": { "en": "Change" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] }
          ]
        }
        """;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly Campaign _campaign;

    public CharacterPlayTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: WorkflowPack));
        _context.SignedIn = _player;
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        foreach (var (id, name) in new[] { (Surveyor, "Surveyor"), (Sense, "Marsh Sense"), (BookArmor, "Reed Mail") })
        {
            _context.Compendium.Seed(CompendiumEntryFactory.Entry(id, name: CompendiumEntryFactory.Text(name)));
        }

        Answer(PluginOperation.ValidateStep, "[]");
        Answer(PluginOperation.DeriveStats, Stats);
        Answer(PluginOperation.Options, "{}");
        Answer(PluginOperation.DescribeRolls, """[{"id":"a","type":"check","text":"1d20"}]""");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task APatchChangesAddsAndRemovesSingleValues()
    {
        var character = Finished();

        await PatchAsync(character, """{"used":{"hitPoints":4,"rage":1},"notes":"Owes a favour"}""");
        var changed = await PatchAsync(character, """{"used":{"hitPoints":6,"rage":null},"conditions":{"dnd-2024:rule:prone":1}}""");

        AssertJson(
            """{"used":{"hitPoints":6},"notes":"Owes a favour","conditions":{"dnd-2024:rule:prone":1}}""", changed.Play!);
        Assert.Empty(Calls(PluginOperation.DeriveStats));
    }

    [Theory]
    [InlineData("{")]
    [InlineData("[]")]
    [InlineData("""{"used":{"hitPoints":-1}}""")]
    [InlineData("""{"unknown":1}""")]
    public async Task AnInvalidPatchChangesNothing(string patch)
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, patch));

        Assert.Null(character.Play);
    }

    [Fact]
    public async Task PlayValuesHaveALimitAndNeedAFinishedCharacterOfTheCaller()
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() =>
            PatchAsync(character, $$"""{"notes":"{{new string('x', Character.PlayMaxLength)}}"}"""));
        await Assert.ThrowsAsync<DomainException>(() => PatchAsync(Seed(Draft()), "{}"));

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => PatchAsync(character, "{}"));
    }

    [Fact]
    public async Task EquipmentAndOverridesAreCalculatedWithThePlayValuesInEveryLanguage()
    {
        var character = Finished();

        var changed = await PatchAsync(character, """{"overrides":{"ac":15}}""");

        Assert.Equal("1.0.0", changed.Calculation!.PluginVersion);
        AssertJson(Stats, changed.Calculation.Stats);
        Assert.Equal(["de", "en"], changed.Calculation.Rolls.Keys.Order());
        var sent = Assert.Single(Calls(PluginOperation.DeriveStats));
        Assert.Equal(15, sent.GetProperty("play").GetProperty("overrides").GetProperty("ac").GetInt32());
    }

    [Fact]
    public async Task ARefreshCalculatesWithTheHighestVersion()
    {
        var character = Finished();
        _context.Has(Plugin("1.1.0", pack: WorkflowPack, api: "1.4"));

        Assert.Equal("1.1.0", (await RefreshAsync(character)).Calculation!.PluginVersion);
    }

    [Fact]
    public async Task AFailingPluginKeepsTheChangeAndTheOldValues()
    {
        var character = Finished(calculation: Calculation(Stats));
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DeriveStats, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(new RuleEngineException(RuleEngineFailure.ScriptError, new RulePluginScript("dnd-2024", "1.0.0", "1.0", ""), "deriveStats", "broken"));

        var changed = await PatchAsync(character, """{"overrides":{"ac":15}}""");

        AssertJson("""{"overrides":{"ac":15}}""", changed.Play!);
        AssertJson(Stats, changed.Calculation!.Stats);
    }

    [Fact]
    public async Task OnlyOpenEntriesAreAddedToTheInventory()
    {
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => PatchAsync(character, Item(BookArmor)));
        await PatchAsync(character, Item(Robe));
    }

    [Fact]
    public async Task ALostBookKeepsTheValuesAndThePlayValuesEditable()
    {
        var character = Finished(Surveyor, Calculation(Stats));
        _context.SourceAccess.UnlockedBooks.Clear();

        var changed = await PatchAsync(
            character,
            """{"used":{"hitPoints":3},"notes":"Hurt","inventory":{"robe":{"entry":"dnd-2024:item:robe","quantity":3,"equipped":false},"map":{"name":"Map","quantity":1}}}""");

        AssertJson(Stats, changed.Calculation!.Stats);
        Assert.Empty(Calls(PluginOperation.DeriveStats));
        Assert.Equal(3, JsonNode.Parse(changed.Play!)!["used"]!["hitPoints"]!.GetValue<int>());
    }

    [Theory]
    [InlineData("""{"overrides":{"ac":15}}""")]
    [InlineData("""{"inventory":{"robe":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":true}}}""")]
    [InlineData("""{"inventory":{"second":{"entry":"dnd-2024:item:robe","quantity":1}}}""")]
    public async Task WhileABookIsMissingNothingThatNeedsACalculationChanges(string patch)
    {
        var character = Finished(Surveyor, Calculation(Stats));
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, patch));
        Assert.Null(character.Play);
    }

    [Fact]
    public async Task AnItemSplitIntoTwoIsCalculated()
    {
        var character = Finished(calculation: Calculation(Stats));

        await PatchAsync(character, SplitRobe);

        var sent = Assert.Single(Calls(PluginOperation.DeriveStats));
        Assert.Equal(2, sent.GetProperty("play").GetProperty("inventory").EnumerateObject().Count());
    }

    [Fact]
    public async Task WhileABookIsMissingASplitItemChangesInQuantityAndGoesButNoEquippedCopyComes()
    {
        var character = Finished(calculation: Calculation(Stats));
        await PatchAsync(character, SplitRobe);
        character.RecordCalculation(Calculation(Stats));
        await PatchAsync(character, """{"inventory":{"mail":{"entry":"dnd-2024:armor:reed-mail","quantity":1}}}""");
        _context.SourceAccess.UnlockedBooks.Clear();
        _engine.ClearReceivedCalls();

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(
            character, """{"inventory":{"robe-1":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":true}}}"""));
        await PatchAsync(character, """{"inventory":{"second":{"quantity":4}}}""");
        var removed = await PatchAsync(character, """{"inventory":{"second":null}}""");

        Assert.Equal(["mail", "robe"], JsonNode.Parse(removed.Play!)!["inventory"]!.AsObject().Select(item => item.Key).Order());
        Assert.Empty(Calls(PluginOperation.DeriveStats));
    }

    [Fact]
    public async Task RemovingALockedItemCalculatesTheValuesAgain()
    {
        var character = Finished();
        await PatchAsync(character, Item(BookArmor));
        _context.SourceAccess.UnlockedBooks.Clear();
        _engine.ClearReceivedCalls();
        Assert.Equal((BookArmor, false), Assert.Single((await LockedAsync(character)).Select(option => (option.Id, option.IsChosen))));

        await PatchAsync(character, """{"inventory":{"item":null}}""");

        Assert.Single(Calls(PluginOperation.DeriveStats));
        Assert.Empty(await LockedAsync(character));
    }

    [Fact]
    public async Task ARemovedItemComesBackAsItWasWhileABookIsMissing()
    {
        var character = Finished(Surveyor, Calculation(Stats));
        _context.SourceAccess.UnlockedBooks.Clear();
        await PatchAsync(character, """{"inventory":{"map":{"name":"Map","quantity":1}}}""");

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(
            character, """{"inventory":{"robe":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":true}}}"""));
        var restored = await PatchAsync(
            character, """{"inventory":{"robe":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":false}}}""");

        Assert.NotNull(JsonNode.Parse(restored.Play!)!["inventory"]!["robe"]);
        Assert.Empty(Calls(PluginOperation.DeriveStats));
    }

    [Fact]
    public async Task AnOverlappingSaveKeepsBothChanges()
    {
        var character = Finished();
        _context.Characters.CompetingSaves.Enqueue(SavedMeanwhile(character));

        var changed = await PatchAsync(character, """{"used":{"hitPoints":4}}""");

        AssertJson("""{"notes":"Meanwhile","used":{"hitPoints":4}}""", changed.Play!);
    }

    [Fact]
    public async Task EndlessConflictsAreReported()
    {
        var character = Finished();
        for (var attempt = 0; attempt <= ChangeCharacterPlayCommandHandler.MaxRetries; attempt++)
        {
            _context.Characters.CompetingSaves.Enqueue(SavedMeanwhile(character));
        }

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => PatchAsync(character, """{"used":{"hitPoints":4}}"""));
        Assert.Empty(_context.Characters.CompetingSaves);
    }

    [Fact]
    public async Task ALockedItemBlocksEveryCompletionAndTheLevelUpUntilItIsRemoved()
    {
        var character = Finished();
        await PatchAsync(character, Item(BookArmor));
        await StartAsync(character, "level-up");
        _context.SourceAccess.UnlockedBooks.Clear();
        _engine.ClearReceivedCalls();

        var locked = Assert.Single(await LockedAsync(character));
        Assert.Equal((false, true), (locked.IsChosen, locked.IsItem));
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => CompleteAsync(character));
        character.DiscardWorkflow(WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => StartAsync(character, "level-up"));
        Assert.Empty(Calls(PluginOperation.DeriveStats));
        AssertJson(Stats, character.Calculation!.Stats);

        await StartAsync(character, "change");
        await PatchAsync(character, """{"inventory":{"item":null}}""");
        Assert.Null((await CompleteAsync(character)).Draft);
        await StartAsync(character, "level-up");
    }

    [Fact]
    public async Task AChosenItemOfTheStartingEquipmentIsUnlockedByReplacingIt()
    {
        var character = Finished(
            BookArmor,
            Calculation($$$$"""{"values":{},"inventory":{"mail":{"entry":"{{{{BookArmor}}}}","quantity":1,"equipped":true}}}"""));
        _context.SourceAccess.UnlockedBooks.Clear();
        await StartAsync(character, "change");
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => CompleteAsync(character));

        await SaveAsync(character, State(1, Robe));
        await CompleteAsync(character);

        Assert.Empty(await LockedAsync(character));
    }

    [Fact]
    public async Task ALockedGrantedEntryDoesNotBlock()
    {
        var character = Finished(calculation: Calculation($$"""{"values":{},"entries":[{"id":"{{Sense}}"}]}"""));
        _context.SourceAccess.UnlockedBooks.Clear();

        await StartAsync(character, "level-up");
        var completed = await CompleteAsync(character);

        AssertJson(Stats, completed.Calculation!.Stats);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AGrantedEntryThatNoLongerExistsFreezesNothing(bool isKnown)
    {
        const string Gone = "dnd-2024:feature:gone";
        if (isKnown)
        {
            _context.Compendium.Seed(CompendiumEntryFactory.Entry(Gone, removedAt: WorldFactory.CreatedAt));
        }

        var character = Finished(calculation: Calculation($$"""{"values":{},"entries":[{"id":"{{Gone}}"}]}"""));

        Assert.Empty(await LockedAsync(character));
        AssertJson(Stats, (await RefreshAsync(character)).Calculation!.Stats);
        Assert.Equal(Gone, Assert.Single(await LockedAsync(Finished(Gone))).Id);
    }

    [Fact]
    public async Task LockedOptionsNameTheBookAndWhatWasChosen()
    {
        var character = Finished(Surveyor, Calculation($$"""{"values":{},"entries":[{"id":"{{Sense}}"},{"id":"{{Robe}}"}]}""")
            with
            {
                PluginVersion = "1.0.0",
                ContentPacks = new Dictionary<ContentPackId, string>(),
                UsedEntries = new Dictionary<CompendiumEntryId, UsedEntry>(),
            });
        Assert.Empty(await LockedAsync(character));
        _context.SourceAccess.UnlockedBooks.Clear();

        var locked = await LockedAsync(character);

        Assert.Equal(
            [("Surveyor", "background", true), ("Marsh Sense", "feature", false)],
            locked.Select(option => (option.Name, option.Type, option.IsChosen)));
        Assert.All(locked, option => Assert.Equal([CompendiumEntryFactory.Book], option.Books));
    }

    [Fact]
    public async Task AnOptionOfARetiredPackNamesTheBook()
    {
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0"), Token);
        var character = Finished(Surveyor);
        await _context.ContentPackRetirements.RetireAsync(ContentPackFactory.Sample, "en", Token);

        var locked = Assert.Single(await LockedAsync(character));

        Assert.Equal(Surveyor, locked.Id);
        Assert.Equal(["Sample"], locked.Books);
    }

    [Fact]
    public async Task ALockedOptionBlocksTheLevelUpUntilItIsReplaced()
    {
        var character = Finished(Surveyor, Calculation(Stats));
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => StartAsync(character, "level-up"));

        await StartAsync(character, "change");
        await SaveAsync(character, State(1, Surveyor));
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => CompleteAsync(character));
        await SaveAsync(character, State(1, "dnd-2024:class:fighter"));
        var replaced = await CompleteAsync(character);

        Assert.Null(replaced.Draft);
        Assert.Single(Calls(PluginOperation.DeriveStats));
        Assert.Empty(await LockedAsync(character));
        await StartAsync(character, "level-up");
    }

    [Fact]
    public async Task TheBookOpensTheLevelUpAgain()
    {
        var character = Finished(Surveyor);
        _context.SourceAccess.UnlockedBooks.Clear();
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => StartAsync(character, "level-up"));

        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        Assert.NotNull((await StartAsync(character, "level-up")).Draft);
    }

    [Fact]
    public async Task AWorkflowStartsOnlyWhenItApplies() =>
        await Assert.ThrowsAsync<InvalidInputException>(() => StartAsync(Finished(level: 3), "level-up"));

    [Theory]
    [InlineData("""{"systemId":"dnd-2024","level":5,"values":{},"choices":{"dnd-2024:class:fighter#x":{"options":["1"]}},"entries":[{"id":"dnd-2024:class:fighter"}]}""")]
    [InlineData("""{"systemId":"dnd-2024","level":2,"values":{},"choices":{"dnd-2024:class:fighter#x":{"options":["2"]}},"entries":[{"id":"dnd-2024:class:fighter"}]}""")]
    [InlineData("""{"systemId":"dnd-2024","level":2,"values":{},"choices":{},"entries":[]}""")]
    [InlineData("""{"systemId":"dnd-2024","level":2,"values":{},"choices":{},"entries":[{"id":"dnd-2024:class:fighter"}],"play":{}}""")]
    public async Task ALevelUpChangesNeitherTheLevelNorEarlierChoices(string state)
    {
        var character = Finished();
        await StartAsync(character, "level-up");

        await Assert.ThrowsAsync<InvalidInputException>(() => SaveAsync(character, state, "points"));
    }

    [Fact]
    public async Task ALevelUpAddsChoicesAndDropsOrphans()
    {
        var character = Finished();
        await StartAsync(character, "level-up");

        var saved = await SaveAsync(
            character,
            """{"systemId":"dnd-2024","level":2,"values":{},"choices":{"level-up#hit-points":{"options":["average"]}},"entries":[{"id":"dnd-2024:class:fighter"}]}""",
            "points");

        Assert.Contains("average", saved.Draft!.State, StringComparison.Ordinal);
    }

    [Fact]
    public async Task DiscardingALevelUpKeepsTheCharacter()
    {
        var character = Finished();
        await StartAsync(character, "level-up");

        var kept = await new DiscardCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new DiscardCharacterWorkflowCommand(character.Id), Token);

        Assert.Null(kept.Draft);
        Assert.Equal(character.State, kept.State);
    }

    [Fact]
    public async Task RefreshingCalculatesAMissingCalculationUnlessSomethingIsLocked()
    {
        var character = Finished(Surveyor);
        _context.SourceAccess.UnlockedBooks.Clear();
        Assert.Null((await RefreshAsync(character)).Calculation);

        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        AssertJson(Stats, (await RefreshAsync(character)).Calculation!.Stats);
    }

    [Fact]
    public async Task AnNpcGetsACharacterThatOnlyItsArticleLinksAndNoListShows()
    {
        _context.SignedIn = _gameMaster;
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person));
        var other = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Old Marta", ArticleCategory.Person));

        var character = await StartNpcAsync(npc);

        Assert.Equal(("Captain Vex", null, npc.Id.Value), (character.Name, character.OwnerId, character.NpcArticleId));
        Assert.Equal(character.Id, npc.Npc!.Statblock!.Value.Value.CharacterId!.Value.Value);
        Assert.Empty(await new ListCampaignCharactersQueryHandler(
                _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy)
            .Handle(new ListCampaignCharactersQuery(_campaign.Id), Token));

        var id = CharacterId.From(character.Id);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => LinkAsync(other, id));
        Assert.Null((await LinkAsync(npc, null)).Npc!.Statblock);
        Assert.Equal(character.Id, (await LinkAsync(npc, id)).Npc!.Statblock!.CharacterId);
    }

    [Fact]
    public async Task OnlyAGameMasterGivesAnNpcACharacter()
    {
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => StartNpcAsync(npc));

        _context.SignedIn = _gameMaster;
        var place = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Harbour", ArticleCategory.Plot));
        await Assert.ThrowsAsync<DomainException>(() => StartNpcAsync(place));

        var character = await StartNpcAsync(npc);
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() =>
            PatchAsync(_context.Characters.All.Single(known => known.Id.Value == character.Id), "{}"));
    }

    private static void AssertJson(string expected, string actual) =>
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), JsonNode.Parse(actual)), actual);

    private static string Item(string entry) =>
        new JsonObject
        {
            ["inventory"] = new JsonObject
            {
                ["item"] = new JsonObject { ["entry"] = entry, ["quantity"] = 1, ["equipped"] = true },
            },
        }.ToJsonString();

    private static string State(int level, params string[] entries) =>
        new JsonObject
        {
            ["systemId"] = "dnd-2024",
            ["level"] = level,
            ["values"] = new JsonObject(),
            ["choices"] = new JsonObject { [$"{entries.FirstOrDefault() ?? "create"}#x"] = JsonNode.Parse("""{"options":["1"]}""") },
            ["entries"] = new JsonArray([.. entries.Select(id => new JsonObject { ["id"] = id })]),
        }.ToJsonString();

    private static CharacterCalculation Calculation(string stats) =>
        new("0.9.0", WorldFactory.CreatedAt, stats, new Dictionary<string, string>());

    private Character Draft(string? state = null) =>
        Character.Start(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "create", "class", state ?? State(1), StateVersions.Current, WorldFactory.CreatedAt);

    private static Character SavedMeanwhile(Character character, string play = """{"notes":"Meanwhile"}""")
    {
        var saved = new Character(
            character.Id,
            character.OwnerId,
            character.RuleSystemId,
            character.Name,
            character.Status,
            character.State,
            character.Draft,
            StateVersions.Current,
            character.Assignments,
            character.Origin,
            character.CreatedForCampaignId,
            character.CreatedAt,
            character.UpdatedAt,
            character.DeletedAt);
        saved.ChangePlay(play, WorldFactory.CreatedAt);
        return saved;
    }

    private Character Seed(Character character)
    {
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private Character Finished(
        string entry = "dnd-2024:class:fighter", CharacterCalculation? calculation = null, int level = 1)
    {
        var state = State(level, entry);
        var character = Draft(state);
        character.SaveDraft("class", state, "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        if (calculation is not null)
        {
            character.RecordCalculation(calculation);
        }

        return Seed(character);
    }

    private void Answer(string operation, string result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(ParseJson(result));

    private JsonElement[] Calls(string operation) =>
    [
        .. _engine.ReceivedCalls()
            .Where(call => (string)call.GetArguments()[2]! == operation)
            .Select(call => (JsonElement)call.GetArguments()[3]!),
    ];

    private async Task<CharacterResponse> PatchAsync(Character character, string patch) =>
        await new ChangeCharacterPlayCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.EntryReplacementCatalog, _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterPlayCommand(character.Id, patch), Token);

    private async Task<CharacterResponse> RefreshAsync(Character character) =>
        await new RefreshCharacterCalculationCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy)
            .Handle(new RefreshCharacterCalculationCommand(character.Id), Token);

    private async Task<IReadOnlyList<LockedOptionResponse>> LockedAsync(Character character) =>
        await new ListLockedOptionsQueryHandler(
                _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, new BookCatalog(_context.ContentPacks), _context.Policy)
            .Handle(new ListLockedOptionsQuery(character.Id, "en"), Token);

    private async Task<CharacterResponse> StartAsync(Character character, string workflow) =>
        await new StartCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new StartCharacterWorkflowCommand(character.Id, workflow), Token);

    private async Task<CharacterResponse> SaveAsync(Character character, string state, string step = "class") =>
        await new SaveCharacterDraftCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.EntryReplacementCatalog, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new SaveCharacterDraftCommand(character.Id, step, state, "Mira"), Token);

    private async Task<CharacterResponse> CompleteAsync(Character character) =>
        await new CompleteCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(character.Id, "en"), Token);

    private async Task<CharacterResponse> StartNpcAsync(Article article) =>
        await new StartNpcCharacterCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.Characters,
                _context.CharacterRules,
                _context.CharacterResponses,
                _context.Policy,
                _context.Readers,
                _context.Clock)
            .Handle(new StartNpcCharacterCommand(article.Id), Token);

    private async Task<ArticleResponse> LinkAsync(Article article, CharacterId? characterId) =>
        await new UpdateArticleCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.ArticleDetails,
                _context.NpcReferences,
                _context.NpcFightMaximums,
                _context.ArticleResponses,
                _context.Policy,
                _context.Readers,
                _context.Clock)
            .Handle(
                new UpdateArticleCommand(
                    article.Id, article.Text().Name, article.Category, article.Status, article.Text().Summary, article.Text().Content, article.ParentId, [],
                    Npc: new NpcDetailsData(Statblock: characterId is { } id ? new NpcStatblockData(CharacterId: id) : null)),
                Token);
}
