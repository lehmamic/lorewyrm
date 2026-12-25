using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Books;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AddCharacterAddition;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.RemoveCharacterAddition;
using DmTool.Application.Characters.Commands.RestoreCharacterAddition;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Application.Characters.Queries.GetCharacterRulePlugin;
using DmTool.Application.Characters.Queries.ListLockedOptions;
using DmTool.Application.Exceptions;
using DmTool.Application.Tests.Migrations;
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
using NodaTime;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterAdditionRulesTests
{
    private const string Common = "dnd-2024:tongue:marsh";
    private const string Sacred = "dnd-2024:tongue:first";
    private const string Gone = "dnd-2024:tongue:gone";
    private const string InBook = "dnd-2024:tongue:heron";
    private const string OtherInBook = "dnd-2024:charm:otter";
    private const string Granted = "dnd-2024:charm:reed";
    private const string SecondBook = "XGE";

    private const string State =
        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[]}""";

    private const string Kinds =
        """
        "additionKinds": [ { "id": "tongue", "label": { "en": "Tongue" }, "from": { "types": ["tongue"], "exceptIds": ["dnd-2024:tongue:first"] }, "as": "speaker" },
                           { "id": "plain", "label": { "en": "Plain" }, "from": { "tags": ["plain"] } } ]
        """;

    private const string Workflows =
        """
        "workflows": [
          { "id": "create", "kind": "create", "steps": [ { "id": "crew" } ] },
          { "id": "change", "kind": "custom", "steps": [ { "id": "crew" }, { "id": "speak", "when": { "has": "dnd-2024:tongue:marsh" } } ],
            "when": { "has": "dnd-2024:tongue:marsh" } }
        ]
        """;

    private const string PackEntries =
        """
        "entries": [
          { "id": "dnd-2024:tongue:marsh", "type": "tongue", "name": { "en": "Marsh" }, "tags": ["plain"] },
          { "id": "dnd-2024:tongue:first", "type": "tongue", "name": { "en": "First" } }
        ]
        """;

    private const string Options = """ "ruleOptions": [ { "id": "rare", "default": false }, { "id": "lore", "default": true } ]""";

    private readonly HandlerContext _context = new();
    private readonly MigratingRuleEngine _engine = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly Campaign _campaign;

    public CharacterAdditionRulesTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster), CampaignMembers.StartedBy(_gameMaster)));
        _context.SignedIn = _gameMaster;
        _engine.Hooks.Clear();
        _context.Compendium.Seed(Entry(InBook, "Heron", CompendiumEntryFactory.Book));
        _context.Compendium.Seed(Entry(OtherInBook, "Otter", SecondBook));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Gone, removedAt: WorldFactory.CreatedAt));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheCalculationSeesAnAdditionByItsEntryAndRoleOnly()
    {
        Install();
        var character = Finished();

        var added = await AddAsync(character, Common, note: "Learned");

        Assert.NotNull(added.Calculation);
        Assert.Equal("""[{"id":"dnd-2024:tongue:marsh","as":"speaker"}]""", AdditionsSentTo(PluginOperation.DeriveStats));

        await RemoveAsync(character, Common);

        Assert.Null(AdditionsSentTo(PluginOperation.DeriveStats));
    }

    [Theory]
    [InlineData(Sacred, "tongue")]
    [InlineData(Sacred, "plain")]
    public async Task AnEntryThatTheKindDoesNotReleaseIsRefused(string entry, string kind)
    {
        Install();
        var character = Finished();

        var refusal = await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(character, entry, kind));

        Assert.Equal($"The entry '{entry}' cannot be added as '{kind}'.", refusal.Message);
        Assert.Empty(character.Additions);
    }

    [Theory]
    [InlineData(Gone)]
    [InlineData("dnd-2024:tongue:unheard-of")]
    [InlineData("mausritter:tongue:squeak")]
    public async Task AnEntryThatTheRuleSystemDoesNotHaveIsRefused(string entry)
    {
        Install();
        var character = Finished();

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddAsync(character, entry));

        Assert.Empty(character.Additions);
    }

    [Theory]
    [InlineData(InBook)]
    [InlineData(OtherInBook)]
    public async Task AnEntryOfAClosedBookIsRefusedAlikeWhetherTheKindReleasesItOrNot(string entry)
    {
        Install();
        var character = Finished();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => AddAsync(character, entry));

        Assert.Empty(character.Additions);
    }

    [Fact]
    public async Task ALongNoteAndARepeatedEntryAreRefused()
    {
        Install();
        var character = Finished();

        await Assert.ThrowsAsync<DomainException>(() =>
            AddAsync(character, Common, note: new string('a', Character.AdditionNoteMaxLength + 1)));
        await AddAsync(character, Common);
        await Assert.ThrowsAsync<DomainException>(() => AddAsync(character, Common));
    }

    [Fact]
    public async Task AnAdditionOfAClosedBookShowsAsLockedStopsNewOnesAndCanBeRemoved()
    {
        Install();
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _engine.Stats = new()
        {
            ["values"] = new JsonObject(),
            ["entries"] = new JsonArray(new JsonObject { ["id"] = InBook }),
        };
        await AddAsync(character, InBook);
        _context.SourceAccess.UnlockedBooks.Clear();
        _engine.Stats = null;

        var locked = await new ListLockedOptionsQueryHandler(
                _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                new BookCatalog(_context.ContentPacks), _context.Policy)
            .Handle(new ListLockedOptionsQuery(character.Id, "en"), Token);
        Assert.Equal(InBook, Assert.Single(locked).Id);
        await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(character, Common));

        _context.Clock.Advance(Duration.FromHours(1));
        var removed = await RemoveAsync(character, InBook);

        Assert.Empty(removed.Additions);
        Assert.Equal(_context.Clock.GetCurrentInstant(), character.Calculation!.CalculatedAt);
    }

    [Fact]
    public async Task RemovingBesideAnotherLockedAdditionKeepsTheFormerCalculation()
    {
        Install();
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await AddAsync(character, InBook);
        await AddAsync(character, Common);
        var calculated = character.Calculation!.CalculatedAt;
        _context.SourceAccess.UnlockedBooks.Clear();
        _context.Clock.Advance(Duration.FromHours(1));

        var removed = await RemoveAsync(character, Common);

        Assert.Equal(InBook, Assert.Single(removed.Additions).EntryId);
        Assert.Equal(calculated, character.Calculation!.CalculatedAt);
    }

    [Fact]
    public async Task ABookThatOpensAgainAfterARemovalBesideALockedAdditionLeavesOutdatedValues()
    {
        Install();
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await AddAsync(character, InBook);
        await AddAsync(character, Common);
        Assert.False(await IsOutdatedAsync(character));
        _context.SourceAccess.UnlockedBooks.Clear();
        await RemoveAsync(character, Common);

        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ValuesThatThePluginFailedToCalculateAfterARemovalAreOutdated()
    {
        Install();
        var character = Finished();
        await AddAsync(character, Common);
        var former = character.Calculation!;
        _engine.FailsOn = PluginOperation.DeriveStats;

        await RemoveAsync(character, Common);

        Assert.Empty(character.Additions);
        Assert.Equal((former.Stats, former.CalculatedAt), (character.Calculation!.Stats, character.Calculation.CalculatedAt));
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ValuesThatThePluginFailedToCalculateForANewAdditionAreOutdated()
    {
        Install();
        var character = Finished();
        await AddAsync(character, Common);
        var former = character.Calculation!;
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _engine.FailsOn = PluginOperation.DeriveStats;

        await AddAsync(character, InBook);

        Assert.Equal([Common, InBook], character.Additions.Select(addition => addition.EntryId.Value));
        Assert.Equal((former.Stats, former.CalculatedAt), (character.Calculation!.Stats, character.Calculation.CalculatedAt));
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ValuesOfARemovalWithoutAnInstalledPluginAreOutdatedOnceItIsBack()
    {
        Install();
        var character = Finished();
        await AddAsync(character, Common);
        var former = character.Calculation!;
        var plugin = Assert.Single(await _context.RulePlugins.ListAsync(Token));
        await _context.RulePlugins.RemoveAsync(
            new RemovedRulePlugin(
                plugin.Id, plugin.ContentHash, RulePluginId.From("dnd-2024@1.0.1"), _context.Clock.GetCurrentInstant(), []),
            Token);

        await RemoveAsync(character, Common);
        _context.Has(plugin);

        Assert.Empty(character.Additions);
        Assert.Equal((former.Stats, former.CalculatedAt), (character.Calculation!.Stats, character.Calculation.CalculatedAt));
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task UndoKeepsOriginRoleNoteAndTimeAlsoAfterTheCampaignChanged()
    {
        Install();
        var character = Finished(inCampaign: false);
        await AddAsync(character, Common, note: "Learned");
        var before = character.Additions;
        var fingerprint = CharacterBackup.Of(character).Fingerprint;
        _context.Clock.Advance(Duration.FromHours(1));
        character.AssignTo(_campaign.Id, RuleSystemCatalog.DnD2024, 1, _context.Clock.GetCurrentInstant());
        await RemoveAsync(character, Common);

        await UndoAsync(character, Common);

        Assert.False(Assert.Single(before).IsFromGameMaster);
        Assert.Equal(before, character.Additions);
        Assert.Equal(fingerprint, CharacterBackup.Of(character).Fingerprint);
        Assert.Equal(
            """[{"id":"dnd-2024:tongue:marsh","as":"speaker"}]""", AdditionsSentTo(PluginOperation.DeriveStats));
    }

    [Theory]
    [InlineData(Common)]
    [InlineData(InBook)]
    public async Task UndoWorksWhileAnOptionIsLockedAndForAnEntryOfAClosedBook(string removed)
    {
        Install();
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await AddAsync(character, InBook);
        _context.Clock.Advance(Duration.FromMinutes(1));
        await AddAsync(character, Common);
        var before = character.Additions;
        _context.SourceAccess.UnlockedBooks.Clear();
        await RemoveAsync(character, removed);

        await UndoAsync(character, removed);

        Assert.Equal(before, character.Additions);
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task RemovingAnAdditionOfAClosedBookAlsoRemovesWhatItGranted()
    {
        Install();
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(Entry(Granted, "Reed", CompendiumEntryFactory.Book));
        _engine.Stats = StatsWith(InBook, Granted);
        await AddAsync(character, InBook);
        _context.SourceAccess.UnlockedBooks.Clear();
        _engine.Stats = null;

        await RemoveAsync(character, InBook);

        Assert.Equal("""{"values":{}}""", character.Calculation!.Stats);
        Assert.Single((await AddAsync(character, Common)).Additions);
    }

    [Fact]
    public async Task RemovingKeepsTheFormerCalculationWhileAnotherEntryGrantsALockedOneThatThePluginLeavesOut()
    {
        Install();
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _engine.Stats = StatsWith(Common, InBook);
        _engine.StatsAskFor = InBook;
        await AddAsync(character, Common);
        var former = character.Calculation;
        _context.SourceAccess.UnlockedBooks.Clear();
        _engine.Stats = null;

        await RemoveAsync(character, Common);

        Assert.Empty(character.Additions);
        Assert.Equal(
            (former!.Stats, former.CalculatedAt), (character.Calculation!.Stats, character.Calculation.CalculatedAt));
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task APluginWithoutRuleOptionsGetsTheRequestItAlwaysGot()
    {
        Install();
        var character = Finished();
        _campaign.ChangeRuleOptions([new("rare", true)], WorldFactory.CreatedAt);
        character.AddAddition(CompendiumEntryId.From(Common), null, null, true, WorldFactory.CreatedAt);

        await ChangeAsync(character);

        Assert.All(RequestsOfValidation(), request => Assert.Equal(
            ["character", "step", "workflow"], request.EnumerateObject().Select(property => property.Name).Order()));
    }

    [Theory]
    [InlineData(true, true)]
    [InlineData(false, false)]
    public async Task AValidationGetsEveryOptionAndTheKeptChoices(bool inCampaign, bool isRareAllowed)
    {
        Install(Options);
        var character = Finished(inCampaign);
        _campaign.ChangeRuleOptions([new("rare", true), new("former", true)], WorldFactory.CreatedAt);
        character.AddAddition(CompendiumEntryId.From(Common), null, null, true, WorldFactory.CreatedAt);

        await ChangeAsync(character);

        var requests = RequestsOfValidation();
        Assert.Equal(2, requests.Length);
        Assert.All(requests, request =>
        {
            Assert.Equal(
                $$"""{"rare":{{(isRareAllowed ? "true" : "false")}},"lore":true}""",
                request.GetProperty("ruleOptions").GetRawText());
            Assert.Equal("""{"choices":{},"entries":[]}""", request.GetProperty("kept").GetRawText());
            Assert.Single(request.GetProperty("character").GetProperty("additions").EnumerateArray());
        });
    }

    [Fact]
    public async Task ADraftSentWithAdditionsIsRefused()
    {
        Install();
        var character = Finished();
        character.AddAddition(CompendiumEntryId.From(Common), null, null, true, WorldFactory.CreatedAt);
        await StartChangeAsync(character);

        var refusal = await Assert.ThrowsAsync<InvalidInputException>(() => new SaveCharacterDraftCommandHandler(
                    _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules,
                    _context.CharacterOptions, _context.EntryReplacementCatalog, _context.CharacterResponses,
                    _context.Policy, _context.Clock)
                .Handle(
                    new SaveCharacterDraftCommand(
                        character.Id,
                        "crew",
                        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[],"additions":[]}""",
                        "Mira",
                        character.StateVersion.Value),
                    Token)
                .AsTask());

        Assert.Equal("Additions are not part of the choices of a character.", refusal.Message);
    }

    private static JsonObject StatsWith(params string[] entries) => new()
    {
        ["values"] = new JsonObject(),
        ["entries"] = new JsonArray([.. entries.Select(id => new JsonObject { ["id"] = id })]),
    };

    private static CompendiumEntry Entry(string id, string name, string book) =>
        CompendiumEntryFactory.Entry(
            id, name: CompendiumEntryFactory.Text(name), sources: [new EntrySource(book, SourceKind.Book, null)]);

    private void Install(string? more = null) =>
        _context.Has(Plugin(
            "1.0.0", pack: "{" + string.Join(",", new[] { PackEntries, Kinds, Workflows, more }.OfType<string>()) + "}"));

    private Character Finished(bool inCampaign = true)
    {
        var character = Character.Start(
            inCampaign ? _campaign.Id : null,
            _gameMaster,
            RuleSystemCatalog.DnD2024,
            "create",
            "crew",
            State,
            StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft("crew", State, "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private string? AdditionsSentTo(string operation) =>
        _engine.Inputs.Last(call => call.Operation == operation).Input.TryGetProperty("additions", out var additions)
            ? additions.GetRawText()
            : null;

    private JsonElement[] RequestsOfValidation() =>
        [.. _engine.Inputs.Where(call => call.Operation == PluginOperation.ValidateStep).Select(call => call.Input)];

    private async Task StartChangeAsync(Character character) =>
        await new StartCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new StartCharacterWorkflowCommand(character.Id, "change"), Token);

    private async Task ChangeAsync(Character character)
    {
        await StartChangeAsync(character);
        await new CompleteCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine), _context.CharacterResponses,
                _context.Policy, _context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(character.Id), Token);
    }

    private async Task<CharacterResponse> AddAsync(
        Character character, string entry, string kind = "tongue", string? note = null) =>
        await new AddCharacterAdditionCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterAccess, _context.CharacterRules,
                _context.CharacterOptions, _context.EntryReplacementCatalog,
                _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new AddCharacterAdditionCommand(character.Id, kind, entry, note), Token);

    private async Task<bool> IsOutdatedAsync(Character character) =>
        (await new GetCharacterRulePluginQueryHandler(
                _context.CharacterLoader(_engine), _context.ContentPacks, _context.CharacterOptions,
                _context.CharacterRules, _context.CharacterAccess, _context.Policy)
            .Handle(new GetCharacterRulePluginQuery(character.Id, null), Token)).IsCalculationOutdated;

    private async Task<CharacterResponse> UndoAsync(Character character, string entry) =>
        await new RestoreCharacterAdditionCommandHandler(_context.CharacterAdditionEditor(_engine), _context.Policy)
            .Handle(new RestoreCharacterAdditionCommand(character.Id, entry), Token);

    private async Task<CharacterResponse> RemoveAsync(Character character, string entry) =>
        await new RemoveCharacterAdditionCommandHandler(_context.CharacterAdditionEditor(_engine), _context.Policy)
            .Handle(new RemoveCharacterAdditionCommand(character.Id, entry), Token);
}
