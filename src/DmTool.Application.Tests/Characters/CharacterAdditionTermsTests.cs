using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AddCharacterAddition;
using DmTool.Application.Characters.Commands.ChangeCharacterPlay;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterAdditionTermsTests
{
    private const string Tune = "dnd-2024:tune:ebb-hum";
    private const string Sheet = "dnd-2024:gear:tune-sheet";

    private const string Pack =
        """
        {
          "entries": [
            { "id": "dnd-2024:tune:ebb-hum", "type": "tune", "name": { "en": "Ebb Hum" } },
            { "id": "dnd-2024:tongue:heron", "type": "tongue", "name": { "en": "Heron" } },
            { "id": "dnd-2024:gear:tune-sheet", "type": "gear", "name": { "en": "Tune Sheet" } },
            { "id": "dnd-2024:gear:boat-hook", "type": "gear", "name": { "en": "Boat Hook" } }
          ],
          "additionKinds": [
            { "id": "tune", "label": { "en": "Tune" }, "from": { "types": ["tune"] }, "ownerMayAdd": true, "terms": true,
              "currencies": [ { "key": "pearls", "label": { "en": "pe" }, "value": 10 },
                              { "key": "shells", "label": { "en": "sh" }, "value": 1 } ] },
            { "id": "tongue", "label": { "en": "Tongue" }, "from": { "types": ["tongue"] }, "ownerMayAdd": true }
          ],
          "itemContents": [
            { "items": { "ids": ["dnd-2024:gear:tune-sheet"] }, "holds": { "types": ["tune"] }, "label": { "en": "Tune" } }
          ]
        }
        """;

    // Pearls only in the calculated values, shells also in the play values, which win
    private const string Play =
        """{"values":{"shells":3},"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":2,"holds":"dnd-2024:tune:ebb-hum"}}}""";

    private const string Stats = """{"values":{"pearls":1,"shells":99}}""";

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly Campaign _campaign;

    public CharacterAdditionTermsTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: Pack));
        _context.SignedIn = _player;
        Answer(PluginOperation.DeriveStats, Stats);
        Answer(PluginOperation.DescribeRolls, """[{"id":"a","type":"check","text":"1d20"}]""");
        AnswerTerms(Ways(
            """{"id":"sheet","label":"From a sheet","cost":{"amount":8,"currency":"shells"},"days":1,"consumes":"tune-sheet-1","roll":{"label":"Reach","target":10,"loses":["item"]}}""",
            """{"id":"elder","label":"From an elder","cost":{"amount":12,"currency":"shells"},"days":3}"""));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ASucceededRollPaysWithChangeUsesUpOnePieceAndAddsTheEntry()
    {
        var character = Finished();

        var attempt = await AddAsync(character, "sheet", rollTotal: 10);

        Assert.True(attempt.IsAdded);
        Assert.Equal(Tune, Assert.Single(attempt.Character.Additions).EntryId);
        AssertJson(
            """{"values":{"shells":5,"pearls":0},"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":1,"holds":"dnd-2024:tune:ebb-hum"}}}""",
            character.Play!);
        var request = Assert.Single(Calls(PluginOperation.AdditionTerms));
        Assert.Equal(("tune", Tune), (request.GetProperty("kind").GetString(), request.GetProperty("entries")[0].GetString()));
        Assert.Equal(
            Sheet, request.GetProperty("character").GetProperty("play").GetProperty("inventory").GetProperty("tune-sheet-1").GetProperty("entry").GetString());
    }

    [Theory]
    [InlineData("""["item"]""", """{"values":{"shells":3},"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":1,"holds":"dnd-2024:tune:ebb-hum"}}}""")]
    [InlineData("""["cost","item"]""", """{"values":{"shells":5,"pearls":0},"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":1,"holds":"dnd-2024:tune:ebb-hum"}}}""")]
    [InlineData("[]", Play)]
    public async Task AFailedRollTakesOnlyWhatThePluginSaysAndAddsNothing(string loses, string play)
    {
        AnswerTerms(Ways(
            $$$"""{"id":"sheet","label":"From a sheet","cost":{"amount":8,"currency":"shells"},"consumes":"tune-sheet-1","roll":{"label":"Reach","target":10,"loses":{{{loses}}}}}"""));
        var character = Finished();

        var attempt = await AddAsync(character, "sheet", rollTotal: 9);

        Assert.False(attempt.IsAdded);
        Assert.Empty(attempt.Character.Additions);
        AssertJson(play, character.Play!);
    }

    [Fact]
    public async Task TheLastPieceIsRemovedAndTheCalculatedInventoryIsStoredWhenThePlayerHasNone()
    {
        const string Carried =
            """{"values":{"shells":20},"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":1},"boat-hook-1":{"entry":"dnd-2024:gear:boat-hook","quantity":1}}}""";
        Answer(PluginOperation.DeriveStats, Carried);
        var character = Finished(play: null, stats: Carried);

        Assert.True((await AddAsync(character, "sheet", rollTotal: 12)).IsAdded);

        AssertJson(
            """{"values":{"shells":12},"inventory":{"boat-hook-1":{"entry":"dnd-2024:gear:boat-hook","quantity":1}}}""",
            character.Play!);
    }

    [Fact]
    public async Task AWayWithoutRollAddsTheEntryAtItsCost()
    {
        var character = Finished();

        var attempt = await AddAsync(character, "elder");

        Assert.True(attempt.IsAdded);
        AssertJson(
            """{"values":{"shells":1,"pearls":0},"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":2,"holds":"dnd-2024:tune:ebb-hum"}}}""",
            character.Play!);
    }

    [Theory]
    [InlineData("""{"offered":false}""", "elder", null, "does not offer this kind")]
    [InlineData("""{"offered":true,"entries":{}}""", "elder", null, "does not offer 'dnd-2024:tune:ebb-hum'")]
    [InlineData("""{"offered":true,"entries":{"dnd-2024:tune:ebb-hum":{"locked":"Needs level 2."}}}""", "elder", null, "locked for this character: Needs level 2.")]
    [InlineData(null, null, null, "Choose how the character gets 'dnd-2024:tune:ebb-hum': 'sheet', 'elder'.")]
    [InlineData(null, "ferry", null, "has no way 'ferry'")]
    [InlineData(null, "sheet", null, "needs a roll of at least 10")]
    [InlineData(null, "elder", 12, "needs no roll")]
    public async Task WhatThePluginDoesNotOpenIsRefused(string? terms, string? way, int? rollTotal, string message)
    {
        if (terms is not null)
        {
            AnswerTerms(terms);
        }

        await AssertRefusedAsync(way, rollTotal, message);
    }

    [Theory]
    [InlineData("""{"id":"elder","label":"Elder","cost":{"amount":2,"currency":"coins"}}""", "'coins', which is no currency of the kind")]
    [InlineData("""{"id":"elder","label":"Elder","cost":{"amount":14,"currency":"shells"}}""", "1 of the smallest coin are missing")]
    [InlineData("""{"id":"elder","label":"Elder","consumes":"gone-1"}""", "uses up the item 'gone-1', which the character does not carry")]
    public async Task WhatTheCharacterCannotPayIsRefusedAlsoBeforeARoll(string way, string message)
    {
        AnswerTerms(Ways(way));

        await AssertRefusedAsync("elder", null, message);
    }

    [Fact]
    public async Task AnEntryTheCharacterHasIsNotBoughtAgain()
    {
        var character = Finished();
        await AddAsync(character, "elder");

        var refusal = await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(character, "elder"));

        Assert.Contains("already has this entry", refusal.Message, StringComparison.Ordinal);
        Assert.Single(Calls(PluginOperation.AdditionTerms));
    }

    [Theory]
    [InlineData("""{"choices":{"create#origin":{"entries":["dnd-2024:tune:ebb-hum"]}},"entries":[]}""", Stats)]
    [InlineData("""{"choices":{},"entries":[{"id":"dnd-2024:gear:boat-hook","children":[{"id":"dnd-2024:tune:ebb-hum"}]}]}""", Stats)]
    [InlineData("""{"choices":{},"entries":[]}""", """{"values":{"shells":99},"entries":[{"id":"dnd-2024:tune:ebb-hum"}]}""")]
    public async Task AnEntryPickedNestedOrGrantedIsNotBought(string owned, string stats)
    {
        var character = Finished(stats: stats, owned: owned);

        var refusal = await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(character, "elder"));

        Assert.Contains("already has this entry", refusal.Message, StringComparison.Ordinal);
        Assert.Empty(Calls(PluginOperation.AdditionTerms));
    }

    [Fact]
    public async Task AKindWithoutTermsAddsAsBeforeAndTakesNoWay()
    {
        var character = Finished();

        var attempt = await AddAsync(character, way: null, kind: "tongue", entry: "dnd-2024:tongue:heron");
        var refusal = await Assert.ThrowsAsync<InvalidInputException>(
            () => AddAsync(character, "elder", kind: "tongue", entry: "dnd-2024:tongue:heron"));

        Assert.True(attempt.IsAdded);
        Assert.Contains("has no terms", refusal.Message, StringComparison.Ordinal);
        AssertJson(Play, character.Play!);
        Assert.Empty(Calls(PluginOperation.AdditionTerms));
    }

    [Theory]
    [InlineData("""{"inventory":{"tune-sheet-1":{"holds":"dnd-2024:tongue:heron"}}}""", "cannot hold 'dnd-2024:tongue:heron'")]
    [InlineData("""{"inventory":{"boat-hook-1":{"entry":"dnd-2024:gear:boat-hook","quantity":1,"holds":"dnd-2024:tune:ebb-hum"}}}""", "'dnd-2024:gear:boat-hook' holds no entry")]
    public async Task AnItemHoldsOnlyWhatThePackLetsItHold(string patch, string message)
    {
        var character = Finished();

        var refusal = await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, patch));

        Assert.Contains(message, refusal.Message, StringComparison.Ordinal);
        AssertJson(Play, character.Play!);
    }

    [Fact]
    public async Task AnItemHoldsAnEntryThePackLetsItHold()
    {
        var character = Finished(play: """{"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":1}}}""");

        await PatchAsync(character, """{"inventory":{"tune-sheet-1":{"holds":"dnd-2024:tune:ebb-hum"}}}""");

        Assert.Equal(Tune, (string?)JsonNode.Parse(character.Play!)!["inventory"]!["tune-sheet-1"]!["holds"]);
    }

    [Fact]
    public async Task AHeldEntryOfAClosedBookIsRefused()
    {
        const string Hidden = "dnd-2024:tune:hidden";
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Hidden));
        var character = Finished(play: """{"inventory":{"tune-sheet-1":{"entry":"dnd-2024:gear:tune-sheet","quantity":1}}}""");

        await Assert.ThrowsAsync<CharacterOptionLockedException>(
            () => PatchAsync(character, """{"inventory":{"tune-sheet-1":{"holds":"dnd-2024:tune:hidden"}}}"""));
    }

    private async Task AssertRefusedAsync(string? way, int? rollTotal, string message)
    {
        var character = Finished();

        var refusal = await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(character, way, rollTotal));

        Assert.Contains(message, refusal.Message, StringComparison.Ordinal);
        Assert.Empty(character.Additions);
        AssertJson(Play, character.Play!);
    }

    private static string Ways(params string[] ways) =>
        $$"""{"offered":true,"entries":{"{{Tune}}":{"ways":[{{string.Join(',', ways)}}]""" + "}}}";

    private Character Finished(string? play = Play, string stats = Stats, string owned = """{"choices":{},"entries":[]}""")
    {
        var character = Character.Start(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "create", "class", "{}", StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft(
            "class", $$"""{"systemId":"dnd-2024","level":1,"values":{},{{owned[1..^1]}}}""", "Mira",
            WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.RecordCalculation(
            new CharacterCalculation("1.0.0", WorldFactory.CreatedAt, stats, new Dictionary<string, string>()));
        if (play is not null)
        {
            character.ChangePlay(play, WorldFactory.CreatedAt);
        }

        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private void AnswerTerms(string terms) => Answer(PluginOperation.AdditionTerms, terms);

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

    private async Task<CharacterAdditionAttemptResponse> AddAsync(
        Character character, string? way, int? rollTotal = null, string kind = "tune", string entry = Tune) =>
        await _context.AddCharacterAdditionHandler(_engine)
            .Handle(new AddCharacterAdditionCommand(character.Id, kind, entry, null, way, rollTotal), Token);

    private async Task PatchAsync(Character character, string patch) =>
        await new ChangeCharacterPlayCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.EntryReplacementCatalog, _context.CharacterCalculator(_engine), _context.CharacterResponses,
                _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterPlayCommand(character.Id, patch), Token);

    private static void AssertJson(string expected, string actual) =>
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), JsonNode.Parse(actual)), actual);
}
