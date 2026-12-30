using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterChoice;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Queries.GetCharacterKeptChoices;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class ChangeCharacterChoiceTests
{
    private const string Tongues = "dnd-2024:crew:pole#tongues";
    private const string Marsh = "dnd-2024:tongue:marsh";
    private const string Heron = "dnd-2024:tongue:heron";
    private const string BookTongue = "dnd-2024:tongue:court";
    private const string Heroned = $$"""{"entries":["{{Heron}}"]}""";

    private const string Pick = """ "type": "pick", "count": 1, "label": { "en": "Pick" }, "options": [ { "id": "a", "label": { "en": "A" } } ] """;

    private const string Oath = "dnd-2024:crew:pole#oath";
    private const string Lesson = "dnd-2024:crew:pole#lesson";
    private const string Riddle = "dnd-2024:crew:pole#riddle";
    private const string Trade = "dnd-2024:crew:pole#trade";
    private const string Drills = "dnd-2024:crew:pole#drills";
    private const string Focus = "dnd-2024:crew:pole#focus";
    private const string SecondFocus = Focus + "@2";

    private const string Oaths =
        $$"""
        { "id": "oath", "changes": [ { "at": "night" } ], "type": "pick", "count": 1, "label": { "en": "Oath" }, "options": [
          { "id": "silence", "label": { "en": "Silence" } },
          { "id": "teaching", "label": { "en": "Teaching" }, "grants": [ { "type": "choice", "choice":
            { "id": "lesson", "type": "pick", "count": 1, "label": { "en": "Lesson" }, "options": [
              { "id": "knots", "label": { "en": "Knots" }, "grants": [ { "type": "choice", "choice":
                { "id": "riddle", {{Pick}} } } ] },
              { "id": "ladders", "label": { "en": "Ladders" } }
            ] } } ] }
        ] },
        { "id": "trade", "changes": [ { "at": "learn" } ], {{Pick}} }
        """;

    private const string Workflows =
        $$"""
        "workflows": [
          { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
            { "id": "crew", "label": { "en": "Crew" }, "kind": "select-entry" },
            { "id": "drills", "label": { "en": "Drills" }, "kind": "choices" },
            { "id": "habits", "label": { "en": "Habits" }, "kind": "choices", "choices": [
              { "id": "watch", "changeAt": ["breather"], {{Pick}} },
              { "id": "home", {{Pick}} },
              { "id": "motto", "changeAt": ["night"], {{Pick}} },
              { "id": "spare", "optional": true, {{Pick}} },
              { "id": "pair", "type": "pick", "count": 2, "label": { "en": "Pair" }, "options": [
                { "id": "a", "label": { "en": "A" } }, { "id": "b", "label": { "en": "B" } } ] }
            ] }
          ] },
          { "id": "learn", "kind": "advance", "label": { "en": "Learn" }, "steps": [] }
        ]
        """;

    private const string Entries =
        $$"""
        "entries": [
          { "id": "dnd-2024:crew:pole", "type": "crew", "name": { "en": "Pole" }, "replaces": ["dnd-2024:crew:old-pole"],
            "choices": [
              { "id": "tongues", "changeAt": ["night"], {{Pick}} },
              { "id": "oar", {{Pick}} },
              { "id": "drills", "changeAt": ["night"], "type": "pick", "count": { "min": 1, "max": 2 }, "label": { "en": "Drills" },
                "options": [ { "id": "drill", "label": { "en": "Drill" }, "grants": [ { "type": "choice", "choice":
                  { "id": "focus", "type": "pick", "count": 1, "label": { "en": "Focus" }, "options": [
                    { "id": "left", "label": { "en": "Left" } }, { "id": "right", "label": { "en": "Right" } } ] } } ] } ] },
              {{Oaths}}
            ] },
          { "id": "dnd-2024:crew:gone", "type": "crew", "name": { "en": "Gone" },
            "choices": [ { "id": "tongues", "changeAt": ["night"], {{Pick}} } ] },
          { "id": "{{Marsh}}", "type": "tongue", "name": { "en": "Marsh" } },
          { "id": "{{Heron}}", "type": "tongue", "name": { "en": "Heron" }, "replaces": ["dnd-2024:tongue:old-heron"] }
        ]
        """;

    private const string Declared =
        $$"""{ {{Entries}}, "ruleOptions": [ { "id": "rare", "label": { "en": "Rare" }, "default": false } ], {{Workflows}} }""";

    private static string Drilled(int times) =>
        $$"""{"options":[{{string.Join(',', Enumerable.Repeat("\"drill\"", times))}}]}""";

    private static string Focused(string side) => $$"""{"options":["{{side}}"]}""";

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly Dictionary<string, string> _options = [];
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly Campaign _campaign;

    public ChangeCharacterChoiceTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: Declared));
        _context.SignedIn = _player;
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            BookTongue, name: CompendiumEntryFactory.Text("Court"),
            sources: [new EntrySource(CompendiumEntryFactory.Book, SourceKind.Book, null)]));

        Answer(PluginOperation.ValidateStep, _ => "[]");
        Answer(PluginOperation.Options, request => _options.GetValueOrDefault(StepOf(request), "{}"));
        Answer(PluginOperation.DeriveStats, _ => """{"values":{"ac":12}}""");
        Answer(PluginOperation.DescribeRolls, _ => "[]");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ChangesOnlyTheChoiceAndCalculatesTheCharacterAgain()
    {
        var character = Finished();

        var changed = await ChangeAsync(character, Tongues, Heroned);

        var expected = JsonNode.Parse(State())!;
        expected["choices"]![Tongues] = JsonNode.Parse(Heroned);
        Assert.True(JsonNode.DeepEquals(expected, JsonNode.Parse(character.State!)), character.State);
        Assert.Equal("""{"values":{"ac":12}}""", changed.Calculation!.Stats);
        var calculated = Assert.Single(Calls(PluginOperation.DeriveStats));
        Assert.Equal(Heron, calculated.GetProperty("choices").GetProperty(Tongues).GetProperty("entries")[0].GetString());
    }

    [Fact]
    public async Task RemovingAPickMovesTheAnswersOfTheOtherAndTheUndoMovesThemBack()
    {
        var character = Finished();
        await ChangeAsync(character, Drills, Drilled(2));
        await ChangeAllAsync(character, new(Focus, Focused("left")), new(SecondFocus, Focused("right")));

        await ChangeAllAsync(character, new(Drills, Drilled(1)), new(Focus, Focused("right")), new(SecondFocus, null));
        var removed = JsonNode.Parse(character.State!)!["choices"]!;
        await ChangeAllAsync(character, new(Drills, Drilled(2)), new(Focus, Focused("left")), new(SecondFocus, Focused("right")));

        var undone = JsonNode.Parse(character.State!)!["choices"]!;
        Assert.Equal("right", (string)removed[Focus]!["options"]![0]!);
        Assert.Null(removed[SecondFocus]);
        Assert.Equal(
            ("left", "right"), ((string)undone[Focus]!["options"]![0]!, (string)undone[SecondFocus]!["options"]![0]!));
    }

    [Fact]
    public async Task AnswersOfPicksDoNotSwapByThemselves()
    {
        var character = Finished();
        await ChangeAsync(character, Drills, Drilled(2));
        await ChangeAllAsync(character, new(Focus, Focused("left")), new(SecondFocus, Focused("right")));

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new(Focus, Focused("right")), new(SecondFocus, Focused("left"))));

        Assert.Equal($"The choice '{Focus}' cannot be changed after the character was created.", refused.Message);
    }

    [Fact]
    public async Task ChecksEveryStepOfTheCreationWithTheRuleOptionsAndWhatWasKept()
    {
        var character = Finished();

        await ChangeAsync(character, Tongues, Heroned);

        var checkedSteps = Calls(PluginOperation.ValidateStep);
        Assert.Equal(["crew", "drills", "habits"], checkedSteps.Select(StepOf));
        Assert.All(checkedSteps, request =>
        {
            Assert.False(request.GetProperty("ruleOptions").GetProperty("rare").GetBoolean());
            Assert.Equal(Marsh, request.GetProperty("kept").GetProperty("choices").GetProperty(Tongues)
                .GetProperty("entries")[0].GetString());
            Assert.Equal(Heron, request.GetProperty("character").GetProperty("choices").GetProperty(Tongues)
                .GetProperty("entries")[0].GetString());
        });
    }

    [Theory]
    [InlineData("create#watch")]
    [InlineData(Tongues)]
    public async Task ChangesAMarkedChoiceOfAStepAndOfAnEntry(string key)
    {
        var character = Finished();

        await ChangeAsync(character, key, """{"options":["b"]}""");

        Assert.Equal("""["b"]""", JsonNode.Parse(character.State!)!["choices"]![key]!["options"]!.ToJsonString());
    }

    [Theory]
    [InlineData("create#home", "The choice 'create#home' cannot be changed after the character was created.")]
    [InlineData("dnd-2024:crew:pole#oar", "The choice 'dnd-2024:crew:pole#oar' cannot be changed after the character was created.")]
    [InlineData("dnd-2024:crew:gone#tongues", "The choice 'dnd-2024:crew:gone#tongues' cannot be changed after the character was created.")]
    [InlineData("create#spare", "The character has not made the choice 'create#spare'.")]
    [InlineData("nonsense", "The character has not made the choice 'nonsense'.")]
    public async Task RefusesAChoiceThatIsNotMarkedOrNotMade(string key, string message)
    {
        var character = Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character, key, Heroned));

        Assert.Equal(message, refused.Message);
        AssertNothingStored(character);
    }

    [Theory]
    [InlineData("create#motto", """{"options":["a"]}""")]
    [InlineData("create#pair", """{"options":["a","b"]}""")]
    public async Task FillsARequiredChoiceThatWasNeverMade(string key, string selection)
    {
        var character = Finished();

        await ChangeAsync(character, key, selection);

        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse(selection), JsonNode.Parse(character.State!)!["choices"]![key]), character.State);
    }

    [Theory]
    [InlineData("create#motto", null, "The choice 'create#motto' needs at least 1 picks.")]
    [InlineData("create#motto", """{"options":[]}""", "The choice 'create#motto' needs at least 1 picks.")]
    [InlineData("create#pair", """{"options":["a"]}""", "The choice 'create#pair' needs at least 2 picks.")]
    public async Task RefusesToFillAGapOnlyPartly(string key, string? selection, string message)
    {
        var character = Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new ChoiceSelectionChange(key, selection)));

        Assert.Equal(message, refused.Message);
        AssertNothingStored(character);
    }

    [Fact]
    public async Task ChangesAndRemovesSeveralChoicesAtOnce()
    {
        var character = Finished();

        await ChangeAllAsync(character, new("create#watch", null), new(Tongues, Heroned));

        var choices = JsonNode.Parse(character.State!)!["choices"]!.AsObject();
        Assert.False(choices.ContainsKey("create#watch"));
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(Heroned), choices[Tongues]));
    }

    [Fact]
    public async Task RefusesAllChoicesWhenOneCannotChange()
    {
        var character = Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new(Tongues, Heroned), new("create#home", """{"options":["b"]}""")));

        Assert.Equal("The choice 'create#home' cannot be changed after the character was created.", refused.Message);
        AssertNothingStored(character);
    }

    [Fact]
    public async Task RefusesNoChoiceAndTheSameChoiceTwice()
    {
        var character = Finished();

        var empty = await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAllAsync(character));
        var twice = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new(Tongues, Heroned), new(Tongues, null)));

        Assert.Equal("There is no choice to change.", empty.Message);
        Assert.Equal($"The choice '{Tongues}' is sent twice.", twice.Message);
        AssertNothingStored(character);
    }

    [Fact]
    public async Task TheChoicesTheHookOffersDecideAboutTheMark()
    {
        var character = Finished();
        _options["drills"] = $$"""{"choices":[{"key":"{{Tongues}}","choice":{ "id": "tongues", {{Pick}} } } ] }""";

        await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character, Tongues, Heroned));

        _options["drills"] = $$"""{"choices":[{"key":"create#home","choice":{ "id": "home", "changeAt": ["night"], {{Pick}} } } ] }""";
        await ChangeAsync(character, "create#home", """{"options":["b"]}""");
    }

    [Fact]
    public async Task OnlyAStepOfTheKindChoicesOffersTheChoicesOfEntries()
    {
        _context.Has(Plugin("1.1.0", pack: Declared.Replace("\"kind\": \"choices\" }", "\"kind\": \"review\" }", StringComparison.Ordinal)));
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character, Tongues, Heroned));
    }

    [Fact]
    public async Task ARefusalOfTheCheckKeepsItsMessagesAndStoresNothing()
    {
        var character = Finished();
        Answer(PluginOperation.ValidateStep, request =>
            StepOf(request) == "crew" ? "[]" : """[{"code":"wrong-count","message":"Choose one."}]""");

        var refused = await Assert.ThrowsAsync<CharacterIncompleteException>(() => ChangeAsync(character, Tongues, Heroned));

        Assert.Equal(["Choose one."], refused.Messages);
        AssertNothingStored(character);
    }

    [Fact]
    public async Task AnOptionOfALockedBookIsRefused()
    {
        var character = Finished();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() =>
            ChangeAsync(character, Tongues, $$"""{"entries":["{{BookTongue}}"]}"""));

        AssertNothingStored(character);
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await ChangeAsync(character, Tongues, $$"""{"entries":["{{BookTongue}}"]}""");
    }

    [Theory]
    [InlineData("{")]
    [InlineData("null")]
    [InlineData("[]")]
    [InlineData("""{"options":"a"}""")]
    [InlineData("""{"entries":["not an id"]}""")]
    [InlineData("""{"unknown":1}""")]
    [InlineData("""{"options":["a"],"options":["b"]}""")]
    public async Task AMalformedSelectionIsRefused(string selection)
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character, Tongues, selection));

        AssertNothingStored(character);
    }

    [Fact]
    public async Task AnOpenWorkflowADeadOrRetiredCharacterAndAHoldAreRefused()
    {
        var open = Finished();
        open.StartWorkflow("level-up", "learn", State(), WorldFactory.CreatedAt);
        var dead = Finished();
        dead.ChangeStatus(CharacterStatus.Dead, WorldFactory.CreatedAt);
        var retired = Finished();
        retired.ChangeStatus(CharacterStatus.Retired, WorldFactory.CreatedAt);
        var held = Finished();
        held.HoldMigration(new MigrationHold(PluginVersion.From("1.0.0"), MigrationHoldReason.Failed, WorldFactory.CreatedAt));

        foreach (var character in (Character[])[open, dead, retired, held])
        {
            await Assert.ThrowsAsync<DomainException>(() => ChangeAsync(character, Tongues, Heroned));
            AssertNothingStored(character);
        }

        Assert.Empty(Calls(PluginOperation.ValidateStep));
    }

    [Fact]
    public async Task TheOwnerAndTheGameMasterChangeItAndNobodyElse()
    {
        var character = Finished();

        _context.SignedIn = _otherPlayer;
        await Assert.ThrowsAsync<AccessDeniedException>(() => ChangeAsync(character, Tongues, Heroned));
        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(character, Tongues, Heroned));

        AssertNothingStored(character);
        _context.SignedIn = _gameMaster;
        await ChangeAsync(character, Tongues, Heroned);
    }

    [Fact]
    public async Task ReplacedIdsInKeyAndSelectionAreFollowed()
    {
        var character = Finished();

        await ChangeAsync(character, "dnd-2024:crew:old-pole#tongues", """{"entries":["dnd-2024:tongue:old-heron"]}""");

        Assert.Equal(
            $$"""["{{Heron}}"]""", JsonNode.Parse(character.State!)!["choices"]![Tongues]!["entries"]!.ToJsonString());
    }

    [Fact]
    public async Task AConcurrentChangeIsTakenOver()
    {
        var character = Finished();
        var meanwhile = Copy(character);
        meanwhile.ChangePlay("""{"notes":"Meanwhile"}""", WorldFactory.CreatedAt);
        _context.Characters.CompetingSaves.Enqueue(meanwhile);

        var changed = await ChangeAsync(character, Tongues, Heroned);

        Assert.Contains("Meanwhile", changed.Play!, StringComparison.Ordinal);
    }

    [Fact]
    public async Task KeptChoicesAreThoseOfTheFinishedCharacterWithOrWithoutRuleOptions()
    {
        var character = Finished();

        var kept = JsonNode.Parse((await KeptAsync(character))!)!;

        Assert.Equal(Marsh, kept["choices"]![Tongues]!["entries"]![0]!.GetValue<string>());
        Assert.Equal("dnd-2024:crew:pole", kept["entries"]![0]!.GetValue<string>());
        _context.Has(Plugin("1.1.0", pack: $$"""{ {{Entries}}, {{Workflows}} }"""));
        Assert.NotNull(await KeptAsync(character));
    }

    [Fact]
    public async Task AFollowUpGoesWithItsOpenerAndUndoBringsItBack()
    {
        var character = Finished(Sworn("teaching", "knots", riddle: "a"));
        var former = character.State!;

        await ChangeAllAsync(character, new(Oath, Picked("silence")), new(Lesson, null), new(Riddle, null));

        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(Sworn("silence")), JsonNode.Parse(character.State!)), character.State);

        await ChangeAllAsync(
            character, new(Oath, Picked("teaching")), new(Lesson, Picked("knots")), new(Riddle, Picked("a")));

        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(former), JsonNode.Parse(character.State!)), character.State);
    }

    [Fact]
    public async Task WhatAChangeClosesIsRemovedEvenWhenItIsNotSent()
    {
        var character = Finished(Sworn("teaching", "knots", riddle: "a"));

        await ChangeAsync(character, Oath, Picked("silence"));

        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(Sworn("silence")), JsonNode.Parse(character.State!)), character.State);
    }

    [Theory]
    [InlineData(Lesson, "The character has not made the choice 'dnd-2024:crew:pole#lesson'.")]
    [InlineData(Riddle, "The character has not made the choice 'dnd-2024:crew:pole#riddle'.")]
    public async Task AFollowUpOfAnOptionThatIsNotChosenStaysClosed(string key, string message)
    {
        var state = Sworn("silence");
        var character = Finished(state);

        var alone = await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character, key, Picked("a")));
        var smuggled = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new(Oath, Picked("silence")), new(key, Picked("a"))));

        Assert.Equal(message, alone.Message);
        Assert.Equal(message, smuggled.Message);
        AssertNothingStored(character, state);
    }

    [Fact]
    public async Task AFollowUpThatTheChangeDoesNotOfferIsRefused()
    {
        var state = Sworn("teaching", "ladders");
        var character = Finished(state);

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new(Oath, Picked("silence")), new(Lesson, Picked("knots"))));

        Assert.Equal($"The choice '{Lesson}' is not offered after this change.", refused.Message);
        AssertNothingStored(character, state);
    }

    [Theory]
    [InlineData("dnd-2024:crew:pole#oar", "cannot be changed after the character was created.")]
    [InlineData(Trade, "cannot be changed after the character was created.")]
    [InlineData("create#home", "cannot be changed after the character was created.")]
    public async Task AFixedOrLevelUpChoiceBesideALegalChangeRefusesAll(string key, string refusal)
    {
        var state = Sworn("silence", trade: "a");
        var character = Finished(state);

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAllAsync(character, new(Oath, Picked("teaching")), new(Lesson, Picked("ladders")), new(key, Picked("b"))));

        Assert.Equal($"The choice '{key}' {refusal}", refused.Message);
        AssertNothingStored(character, state);
    }

    [Fact]
    public async Task FixedChoicesDoNotOpenEachOtherByChangingTheirDefinitions()
    {
        var character = Finished();
        Answer(PluginOperation.Options, request =>
        {
            if (StepOf(request) != "drills")
            {
                return "{}";
            }

            var choices = request.GetProperty("character").GetProperty("choices");
            string Mirrored(string key, string other) =>
                $$"""{"key":"{{key}}","choice":{ "id": "a", "description": { "en": "{{choices.GetProperty(other).GetProperty("options")[0].GetString()}}" }, {{Pick}} } }""";
            return $$"""
                {"choices":[{{Mirrored("create#home", "dnd-2024:crew:pole#oar")}},{{Mirrored("dnd-2024:crew:pole#oar", "create#home")}}]}
                """;
        });

        await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAllAsync(
            character, new("create#home", Picked("b")), new("dnd-2024:crew:pole#oar", Picked("b"))));

        AssertNothingStored(character);
    }

    [Theory]
    [InlineData(5, true)]
    [InlineData(6, true)]
    [InlineData(4, false)]
    public async Task ARaisedPriceBlocksOnlyAChangeThatTakesMoneyAway(int moneyAfter, bool isAccepted)
    {
        _context.Has(Plugin("1.0.1", pack: Declared.Replace("select-entry", "equipment", StringComparison.Ordinal)));
        Answer(PluginOperation.Options, request => StepOf(request) == "crew" ? ShopWith(MoneyOf(request)) : "{}");
        var state = JsonNode.Parse(State())!;
        state["entries"]!.AsArray().Add(JsonNode.Parse($$"""{"id":"{{Marsh}}","as":"purchased"}"""));
        var character = Finished(state.ToJsonString());

        if (isAccepted)
        {
            await ChangeAsync(character, Tongues, Heroned);
            return;
        }

        var refused = await Assert.ThrowsAsync<CharacterIncompleteException>(() => ChangeAsync(character, Tongues, Heroned));

        Assert.Equal(["'Marsh' is not sold like this in the shop, remove the purchase."], refused.Messages);
        AssertNothingStored(character, state.ToJsonString());

        int MoneyOf(JsonElement request) =>
            request.GetProperty("character").GetProperty("choices").GetProperty(Tongues).GetProperty("entries")[0]
                .GetString() == Heron
                ? moneyAfter
                : 5;
    }

    [Fact]
    public async Task AFinishedCharacterCanGiveAllItsPurchasesBackWhereThereIsAShop()
    {
        _context.Has(Plugin("1.0.1", pack: Declared.Replace("select-entry", "equipment", StringComparison.Ordinal)));
        Answer(PluginOperation.Options, request => StepOf(request) == "crew" ? ShopWith(5) : "{}");
        var state = JsonNode.Parse(State())!;
        state["entries"]!.AsArray().Add(JsonNode.Parse($$"""{"id":"{{Marsh}}","as":"purchased"}"""));
        var character = Finished(state.ToJsonString());
        character.StartWorkflow("create", "crew", State(), WorldFactory.CreatedAt);

        await new CompleteCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine), _context.CharacterResponses,
                _context.Policy, _context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(character.Id), Token);

        Assert.Single(JsonNode.Parse(character.State!)!["entries"]!.AsArray());
    }

    private static string ShopWith(int money) =>
        $$"""
        {"shop":{"entries":{"types":["tongue"]},"price":"cost","currencies":[{"key":"mk","label":{"en":"MK"},"value":1}],
          "budget":[{"currency":"mk","amount":{{money}} }] } }
        """;

    private static string Picked(string option) => $$"""{"options":["{{option}}"]}""";

    private static string Sworn(string oath, string? lesson = null, string? riddle = null, string? trade = null)
    {
        var state = JsonNode.Parse(State())!;
        var choices = state["choices"]!.AsObject();
        foreach (var (key, option) in new[] { (Oath, oath), (Lesson, lesson), (Riddle, riddle), (Trade, trade) })
        {
            if (option is not null)
            {
                choices[key] = JsonNode.Parse(Picked(option));
            }
        }

        return state.ToJsonString();
    }

    private static string State() =>
        $$"""
        {"systemId":"dnd-2024","level":1,"values":{},"entries":[{"id":"dnd-2024:crew:pole"}],"choices":{
          "{{Tongues}}":{"entries":["{{Marsh}}"]},
          "dnd-2024:crew:pole#oar":{"options":["a"]},
          "dnd-2024:crew:gone#tongues":{"options":["a"]},
          "create#watch":{"options":["a"]},
          "create#home":{"options":["a"]} } }
        """;

    private Character Finished(string? state = null)
    {
        state ??= State();
        var character = Character.Start(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "create", "crew", state, StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft("crew", state, "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private static Character Copy(Character character) =>
        new(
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

    private static void AssertNothingStored(Character character, string? state = null)
    {
        Assert.True(
            JsonNode.DeepEquals(JsonNode.Parse(state ?? State()), JsonNode.Parse(character.State!)), character.State);
        Assert.Null(character.Calculation);
    }

    private static string StepOf(JsonElement request) => request.GetProperty("step").GetString()!;

    private void Answer(string operation, Func<JsonElement, string> result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => ParseJson(result((JsonElement)call[3])));

    private JsonElement[] Calls(string operation) =>
    [
        .. _engine.ReceivedCalls()
            .Where(call => (string)call.GetArguments()[2]! == operation)
            .Select(call => (JsonElement)call.GetArguments()[3]!),
    ];

    private Task<CharacterResponse> ChangeAsync(Character character, string key, string selection) =>
        ChangeAllAsync(character, new ChoiceSelectionChange(key, selection));

    private async Task<CharacterResponse> ChangeAllAsync(Character character, params ChoiceSelectionChange[] changes) =>
        await new ChangeCharacterChoiceCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.EntryReplacementCatalog, _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine),
                _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterChoiceCommand(character.Id, changes, "en"), Token);

    private async Task<string?> KeptAsync(Character character) =>
        await new GetCharacterKeptChoicesQueryHandler(
                _context.CharacterLoader(_engine), _context.CharacterRules, _context.Policy)
            .Handle(new GetCharacterKeptChoicesQuery(character.Id), Token);
}
