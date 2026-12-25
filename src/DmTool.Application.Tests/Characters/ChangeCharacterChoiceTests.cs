using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterChoice;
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

    private const string Workflows =
        $$"""
        "workflows": [
          { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
            { "id": "crew", "label": { "en": "Crew" }, "kind": "select-entry" },
            { "id": "drills", "label": { "en": "Drills" }, "kind": "choices" },
            { "id": "habits", "label": { "en": "Habits" }, "kind": "choices", "choices": [
              { "id": "watch", "changeAt": ["breather"], {{Pick}} },
              { "id": "home", {{Pick}} },
              { "id": "motto", "changeAt": ["night"], {{Pick}} }
            ] }
          ] }
        ]
        """;

    private const string Entries =
        $$"""
        "entries": [
          { "id": "dnd-2024:crew:pole", "type": "crew", "name": { "en": "Pole" }, "replaces": ["dnd-2024:crew:old-pole"],
            "choices": [
              { "id": "tongues", "changeAt": ["night"], {{Pick}} },
              { "id": "oar", {{Pick}} }
            ] },
          { "id": "dnd-2024:crew:gone", "type": "crew", "name": { "en": "Gone" },
            "choices": [ { "id": "tongues", "changeAt": ["night"], {{Pick}} } ] },
          { "id": "{{Marsh}}", "type": "tongue", "name": { "en": "Marsh" } },
          { "id": "{{Heron}}", "type": "tongue", "name": { "en": "Heron" }, "replaces": ["dnd-2024:tongue:old-heron"] }
        ]
        """;

    private const string Declared =
        $$"""{ {{Entries}}, "ruleOptions": [ { "id": "rare", "label": { "en": "Rare" }, "default": false } ], {{Workflows}} }""";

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
    [InlineData("create#motto", "The character has not made the choice 'create#motto'.")]
    [InlineData("nonsense", "The character has not made the choice 'nonsense'.")]
    public async Task RefusesAChoiceThatIsNotMarkedOrNotMade(string key, string message)
    {
        var character = Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character, key, Heroned));

        Assert.Equal(message, refused.Message);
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

        foreach (var stranger in (UserId[])[_otherPlayer, UserId.New()])
        {
            _context.SignedIn = stranger;
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(character, Tongues, Heroned));
        }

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
    public async Task KeptChoicesAreThoseOfTheFinishedCharacterForAPluginWithRuleOptions()
    {
        var character = Finished();

        var kept = JsonNode.Parse((await KeptAsync(character))!)!;

        Assert.Equal(Marsh, kept["choices"]![Tongues]!["entries"]![0]!.GetValue<string>());
        Assert.Equal("dnd-2024:crew:pole", kept["entries"]![0]!.GetValue<string>());
        _context.Has(Plugin("1.1.0", pack: $$"""{ {{Entries}}, {{Workflows}} }"""));
        Assert.Null(await KeptAsync(character));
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

    private Character Finished()
    {
        var character = Character.Start(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "create", "crew", State(), StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft("crew", State(), "Mira", WorldFactory.CreatedAt);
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

    private static void AssertNothingStored(Character character)
    {
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(State()), JsonNode.Parse(character.State!)), character.State);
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

    private async Task<CharacterResponse> ChangeAsync(Character character, string key, string selection) =>
        await new ChangeCharacterChoiceCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.EntryReplacementCatalog, _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine),
                _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterChoiceCommand(character.Id, key, selection, "en"), Token);

    private async Task<string?> KeptAsync(Character character) =>
        await new GetCharacterKeptChoicesQueryHandler(
                _context.CharacterLoader(_engine), _context.CharacterRules, _context.Policy)
            .Handle(new GetCharacterKeptChoicesQuery(character.Id), Token);
}
