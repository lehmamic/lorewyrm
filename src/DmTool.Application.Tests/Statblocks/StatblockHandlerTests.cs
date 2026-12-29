using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins.Queries.RateEncounter;
using DmTool.Application.Statblocks;
using DmTool.Application.Statblocks.Commands.CopyCompendiumEntry;
using DmTool.Application.Statblocks.Commands.CreateStatblock;
using DmTool.Application.Statblocks.Commands.DeleteStatblock;
using DmTool.Application.Statblocks.Commands.RestoreStatblock;
using DmTool.Application.Statblocks.Commands.UpdateStatblock;
using DmTool.Application.Statblocks.Queries.GetStatblockTemplate;
using DmTool.Application.Statblocks.Queries.DescribeStatblocks;
using DmTool.Application.Statblocks.Queries.GetStatblock;
using DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Statblocks;

public sealed class StatblockHandlerTests : IAsyncLifetime
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private const string StatblockPack =
        """
        {
          "entries": [],
          "statblock": {
            "entryTypes": ["monster"],
            "fields": [
              { "id": "ac", "label": { "en": "AC" }, "widget": "number", "min": 0, "max": 50, "default": 10 },
              { "id": "cr", "label": { "en": "CR" }, "widget": "select", "default": "1/4",
                "options": [{ "id": "1/4", "label": { "en": "1/4" } }, { "id": "2", "label": { "en": "2" } }] },
              { "id": "abilities", "label": { "en": "Abilities" }, "widget": "scores", "min": 1, "max": 30, "default": 10,
                "options": [{ "id": "str", "label": { "en": "STR" } }], "marks": { "id": "saves", "label": { "en": "Save" } } },
              { "id": "skills", "label": { "en": "Skills" }, "widget": "rows",
                "options": [{ "id": "stealth", "label": { "en": "Stealth" } }] },
              { "id": "traits", "label": { "en": "Traits" }, "widget": "markdown" }
            ]
          }
        }
        """;

    private readonly HandlerContext _context = new();
    private readonly FakeStatblockEngine _engine = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly Campaign _campaign;

    public StatblockHandlerTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        var members = CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(world, _gameMaster), members));
        _context.Has(Plugin("1.0.0", pack: StatblockPack));
        _context.SignedIn = _gameMaster;
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private StatblockAccess Access => new(_context.Campaigns);

    private StatblockRules Rules => new(_context.RulePluginSelection, _context.CharacterRuleEngine(_engine));

    private StatblockResolver Resolver => _context.StatblockResolver(_engine);

    private StatblockBases Bases => new(_context.Statblocks, Resolver, _context.EntryReplacementCatalog);

    public async ValueTask InitializeAsync()
    {
        var import = new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns);
        foreach (var name in new[] { SampleContentPack.Dnd, SampleContentPack.Mausritter })
        {
            var sample = SampleContentPack.Load(name);
            await import.Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        }
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task StartsWithTheDefaultsOfTheRuleSystem()
    {
        var statblock = await CreateAsync();

        Assert.Equal("""{"ac":10,"cr":"1/4","abilities":{"str":{"score":10}}}""", statblock.Data);
    }

    [Fact]
    public async Task TheFormOfANewStatblockStartsWithTheChosenValues()
    {
        var guard = await CreateAsync(data: """{"ac":16}""");

        var empty = await TemplateAsync();
        var copy = await TemplateAsync(entryId: CaveToad);
        var own = await TemplateAsync(statblockId: StatblockId.From(guard.Id));

        Assert.Equal(new StatblockTemplateResponse(null, """{"ac":10,"cr":"1/4","abilities":{"str":{"score":10}}}"""), empty);
        Assert.Equal((await CopyAsync(CaveToad)).Data, copy.Data);
        Assert.Equal("Cave Toad", copy.Name);
        Assert.Equal(("Guard", guard.Data), (own.Name, own.Data));
    }

    [Fact]
    public async Task PlayersGetNoTemplate()
    {
        _context.SignedIn = _player;

        await Assert.ThrowsAnyAsync<Exception>(() => TemplateAsync(entryId: CaveToad));
    }

    [Fact]
    public async Task ACopyFromTheFormRemembersItsMonster()
    {
        var copy = await CreateAsync(data: """{"ac":16}""", copiedFromEntryId: CaveToad);

        Assert.Equal(CaveToad, copy.CopiedFromEntryId);
        await Assert.ThrowsAnyAsync<Exception>(() => CreateAsync(copiedFromEntryId: "dnd-2024:monster:no-toad"));
    }

    [Theory]
    [InlineData("{")]
    [InlineData("[]")]
    [InlineData("""{"speed":"30 ft."}""")]
    [InlineData("""{"ac":"ten"}""")]
    [InlineData("""{"ac":51}""")]
    [InlineData("""{"ac":10.5}""")]
    [InlineData("""{"cr":"3"}""")]
    [InlineData("""{"abilities":{"luck":{"score":10}}}""")]
    [InlineData("""{"abilities":{"str":{"score":31}}}""")]
    [InlineData("""{"abilities":["str"]}""")]
    [InlineData("""{"saves":["luck"]}""")]
    [InlineData("""{"skills":[{"id":"cooking","bonus":2}]}""")]
    [InlineData("""{"skills":[{"id":"stealth","bonus":2},{"id":"stealth","bonus":3}]}""")]
    [InlineData("""{"skills":["stealth"]}""")]
    [InlineData("""{"traits":5}""")]
    public async Task RefusesDataThatDoesNotFitTheFields(string data)
    {
        await Assert.ThrowsAsync<InvalidInputException>(() => CreateAsync(data: data));
        Assert.Empty(_context.Statblocks.All);
    }

    [Fact]
    public async Task ARuleSystemWithoutStatblocksRefusesThem()
    {
        _context.Has(Plugin("1.1.0"));

        await Assert.ThrowsAsync<InvalidInputException>(() => CreateAsync());
    }

    [Theory]
    [InlineData(true, "Cave Toad")]
    [InlineData(false, "Pack Toad")]
    public async Task ThePluginReadsTheOpenLayerAndOtherwiseItsOwnPack(bool isOpen, string name)
    {
        var toad = $$$"""{"id":"{{{CaveToad}}}","type":"monster","name":{"en":"Pack Toad"}}""";
        _context.Has(Plugin(
            "1.1.0", pack: StatblockPack.Replace("\"entries\": []", $"\"entries\": [{toad}]", StringComparison.Ordinal)));
        _engine.Asks = CaveToad;
        if (!isOpen)
        {
            _context.SourceAccess.UnlockedBooks.Clear();
        }

        var rules = await Rules.RequireAsync(_campaign, Token);
        await rules.DescribeAsync("{}", "en", Token);

        Assert.Equal(name, _engine.LastSeen!.Value.GetProperty("name").GetProperty("en").GetString());
        Assert.DoesNotContain(SourceScope.Character, _context.SourceAccess.CampaignScopes);
    }

    [Fact]
    public async Task CopiesAMonsterInTheRequestedLanguage()
    {
        var copy = await CopyAsync(CaveToad, "de");

        Assert.Equal(("Höhlenkröte", CaveToad, null), (copy.Name, copy.CopiedFromEntryId, copy.BaseEntryId));
        var data = ParseJson(copy.Data);
        Assert.Equal(11, data.GetProperty("ac").GetInt32());
        Assert.Equal("Eine bleiche Kröte der tiefen Höhlen.", data.GetProperty("traits").GetString());
    }

    [Theory]
    [InlineData("dnd-2024:monster:unknown", typeof(ReferenceNotFoundException))]
    [InlineData("toad", typeof(InvalidInputException))]
    [InlineData("dnd-2024:spell:frost-veil", typeof(InvalidInputException))]
    [InlineData("mausritter:item:twig-spear", typeof(InvalidInputException))]
    public async Task CopiesOnlyMonstersOfTheOwnSystem(string entryId, Type exception)
    {
        await Assert.ThrowsAsync(exception, () => CopyAsync(entryId));
        await Assert.ThrowsAsync(exception, () => CreateAsync(baseEntryId: entryId));
    }

    [Fact]
    public async Task AMonsterOfALockedBookCannotBeCopiedOrUsedAsABase()
    {
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => CopyAsync(CaveToad));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => CreateAsync(baseEntryId: CaveToad));
        Assert.Empty(_engine.Calls);
    }

    [Theory]
    [InlineData(false, "Free Toad", 1)]
    [InlineData(true, "Book Toad", 2)]
    public async Task AMonsterWithTwoLayersIsCopiedAndDerivedFromTheOneThatIsShown(bool isBookOpen, string name, int armorClass)
    {
        const string id = "dnd-2024:monster:layered-toad";
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            id,
            CompendiumEntryFactory.SrdLayer(name: CompendiumEntryFactory.Text("Free Toad"), data: """{"ac":1,"cr":"2"}"""),
            CompendiumEntryFactory.Layer(name: CompendiumEntryFactory.Text("Book Toad"), data: """{"ac":2,"cr":"2"}""")));
        if (!isBookOpen)
        {
            _context.SourceAccess.UnlockedBooks.Clear();
        }

        var copy = await CopyAsync(id);
        var derived = await DescribeAsync(await CreateAsync(baseEntryId: id));

        Assert.Equal((name, armorClass), (copy.Name, ParseJson(copy.Data).GetProperty("ac").GetInt32()));
        Assert.Equal(armorClass, ParseJson(derived.Data).GetProperty("ac").GetInt32());
    }

    [Theory]
    [InlineData("1.3", "1.0.0")]
    [InlineData("1.4", "1.1.0")]
    [InlineData(null, "1.1.0")]
    [InlineData("2.0", "1.1.0")]
    public async Task NewDataIsSavedWithTheVersionOfTheClient(string? client, string created)
    {
        InstallTwoVersions();

        var statblock = await CreateAsync(data: """{"ac":14}""", client: client);

        Assert.Equal(created, StateVersionOf(statblock));
    }

    [Fact]
    public async Task AnEditBasedOnAnOlderVersionIsRefused()
    {
        InstallTwoVersions();
        var former = Statblock.Create(
            _campaign.Id, "Former", "{}", null, PluginVersion.From("0.9.5"), WorldFactory.CreatedAt);
        await _context.Statblocks.AddAsync(former, Token);
        var opened = former.ToResponse();

        await Assert.ThrowsAsync<ConflictException>(() =>
            UpdateAsync(opened, """{"ac":15}""", stateVersion: "0.9.5"));
        await UpdateAsync(opened, """{"ac":15}""", stateVersion: "1.1.0");

        Assert.Equal(("1.1.0", """{"ac":15}"""), (former.StateVersion.Value, former.Data));
    }

    [Fact]
    public async Task DataOfTheServerHasTheVersionOfTheServer()
    {
        InstallTwoVersions();

        Assert.Equal("1.1.0", StateVersionOf(await CreateAsync(client: "1.3")));
        Assert.Equal("1.1.0", StateVersionOf(await CopyAsync(CaveToad)));
    }

    [Fact]
    public async Task OwnValuesWinOverTheBaseAndFollowItsChanges()
    {
        var guard = await CreateAsync("Guard", """{"ac":14,"cr":"1/4"}""");
        var unique = await CreateAsync("One-Eye", """{"cr":"2"}""", baseStatblockId: guard.Id);

        Assert.Equal("""{"ac":14,"cr":"2"}""", (await DescribeAsync(unique)).Data);

        await UpdateAsync(guard, """{"ac":16,"cr":"1/4"}""");
        var view = await DescribeAsync(unique);

        Assert.Equal("""{"ac":16,"cr":"2"}""", view.Data);
        Assert.Equal("""{"ac":16,"cr":"1/4"}""", view.BaseData);
        Assert.Equal(("Guard", true, "CR 2 (en)"), (view.BaseName, view.IsBaseAvailable, view.Summary));
        Assert.Equal("""{"cr":"2"}""", view.Statblock.Data);
    }

    [Fact]
    public async Task ShowsTheOwnValuesWhenTheBaseIsGone()
    {
        var guard = await CreateAsync("Guard");
        var own = await CreateAsync("One-Eye", """{"cr":"2"}""", baseStatblockId: guard.Id);
        var toad = await CreateAsync("Old Toad", """{"cr":"2"}""", baseEntryId: CaveToad);
        Assert.Equal(11, ParseJson((await DescribeAsync(toad)).Data).GetProperty("ac").GetInt32());

        await DeleteAsync(guard);
        _context.SourceAccess.UnlockedBooks.Clear();

        foreach (var unique in new[] { own, toad })
        {
            var view = await DescribeAsync(unique);
            Assert.Equal(("""{"cr":"2"}""", null, false), (view.Data, view.BaseData, view.IsBaseAvailable));
            await UpdateAsync(unique, """{"cr":"2","ac":12}""");
        }
    }

    [Fact]
    public async Task ABaseHasNoBaseItself()
    {
        var guard = await CreateAsync("Guard");
        var unique = await CreateAsync("One-Eye", baseStatblockId: guard.Id);

        await Assert.ThrowsAsync<DomainException>(() => CreateAsync(baseStatblockId: unique.Id));
        await Assert.ThrowsAsync<DomainException>(() => UpdateAsync(guard, "{}", CaveToad));
        await Assert.ThrowsAsync<InvalidInputException>(() => CreateAsync(baseEntryId: CaveToad, baseStatblockId: guard.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => CreateAsync(baseStatblockId: Guid.NewGuid()));
    }

    [Fact]
    public async Task PlayersAndStrangersSeeNothing()
    {
        var statblock = await CreateAsync();

        _context.SignedIn = _player;
        Assert.Empty(await ListAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(statblock));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => DescribeAsync(statblock));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CreateAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => UpdateAsync(statblock, "{}"));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => DeleteAsync(statblock));

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ListAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(statblock));
    }

    [Fact]
    public async Task DeletesAndRestores()
    {
        var statblock = await CreateAsync();

        await DeleteAsync(statblock);
        Assert.Empty(await ListAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(statblock));

        await RestoreAsync(statblock);
        Assert.Equal(statblock.Id, Assert.Single(await ListAsync()).Id);
    }

    [Fact]
    public async Task ASourceKeyIsUniqueAmongTheLiveStatblocks()
    {
        var first = await CreateAsync(sourceKey: "statblock:guard");
        await Assert.ThrowsAsync<ConflictException>(() => CreateAsync(sourceKey: "statblock:guard"));

        await DeleteAsync(first);
        await CreateAsync(sourceKey: "statblock:guard");

        await Assert.ThrowsAsync<ConflictException>(() => RestoreAsync(first));
    }

    [Fact]
    public async Task RatesOwnUniqueAndCompendiumOpponentsTogether()
    {
        var guard = await CreateAsync("Guard", """{"cr":"2"}""");
        var unique = await CreateAsync("Old Toad", """{"cr":"2"}""", baseEntryId: CaveToad);

        await RateAsync(
            new EncounterOpponent(CaveToad),
            new EncounterOpponent(StatblockId: guard.Id, Quantity: 3),
            new EncounterOpponent(StatblockId: unique.Id));

        var opponents = _engine.Calls.Single(call => call.Operation == PluginOperation.Difficulty)
            .Input.GetProperty("opponents").EnumerateArray().ToArray();
        Assert.Equal(
            [("1/4", 1), ("2", 3), ("2", 1)],
            opponents.Select(opponent => (
                opponent.GetProperty("data").GetProperty("cr").GetString(), opponent.GetProperty("quantity").GetInt32())));
        Assert.Equal(11, opponents[2].GetProperty("data").GetProperty("ac").GetInt32());
        Assert.False(opponents[1].TryGetProperty("entry", out _));
    }

    [Fact]
    public async Task AnOpponentIsEitherAnEntryOrAStatblock()
    {
        var guard = await CreateAsync("Guard");

        await Assert.ThrowsAsync<InvalidInputException>(() => RateAsync(new EncounterOpponent()));
        await Assert.ThrowsAsync<InvalidInputException>(() => RateAsync(new EncounterOpponent(CaveToad, 1, guard.Id)));
    }

    [Fact]
    public async Task RatesNoUnknownHiddenOrBaselessStatblock()
    {
        var guard = await CreateAsync("Guard");
        var unique = await CreateAsync("One-Eye", baseStatblockId: guard.Id);
        await DeleteAsync(guard);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => RateAsync(new EncounterOpponent(StatblockId: guard.Id)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => RateAsync(new EncounterOpponent(StatblockId: Guid.Empty)));
        var baseless = await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            RateAsync(new EncounterOpponent(StatblockId: unique.Id)));
        Assert.Contains("One-Eye", baseless.Message, StringComparison.Ordinal);

        await RestoreAsync(guard);
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => RateAsync(new EncounterOpponent(StatblockId: guard.Id)));
    }

    private static PluginCompatibility? Client(string? api) =>
        api is null ? null : new PluginCompatibility([ApiVersion.From(api)]);

    private void InstallTwoVersions()
    {
        _context.Has(Plugin("1.0.0", pack: StatblockPack, api: "1.3"));
        _context.Has(Plugin("1.1.0", pack: StatblockPack, api: "1.4"));
    }

    private string StateVersionOf(StatblockResponse statblock) =>
        _context.Statblocks.All.Single(known => known.Id.Value == statblock.Id).StateVersion.Value;

    private Task<StatblockResponse> CreateAsync(
        string name = "Guard",
        string? data = null,
        string? baseEntryId = null,
        Guid? baseStatblockId = null,
        string? sourceKey = null,
        string? client = null,
        string? copiedFromEntryId = null) =>
        new CreateStatblockCommandHandler(_context.Statblocks, Access, Rules, Bases, Resolver, _context.Policy, _context.Clock)
            .Handle(
                new CreateStatblockCommand(
                    _campaign.Id,
                    name,
                    data,
                    null,
                    baseEntryId,
                    baseStatblockId is { } id ? StatblockId.From(id) : null,
                    sourceKey,
                    Client(client),
                    copiedFromEntryId),
                Token)
            .AsTask();

    private Task<StatblockTemplateResponse> TemplateAsync(string? entryId = null, StatblockId? statblockId = null) =>
        new GetStatblockTemplateQueryHandler(
                _context.Statblocks, _context.StatblockMigrator(_engine), Access, Rules, Resolver, _context.Policy)
            .Handle(new GetStatblockTemplateQuery(_campaign.Id, entryId, statblockId, "en"), Token)
            .AsTask();

    private Task<StatblockResponse> CopyAsync(string entryId, string locale = "en") =>
        new CopyCompendiumEntryCommandHandler(_context.Statblocks, Access, Rules, Resolver, _context.Policy, _context.Clock)
            .Handle(new CopyCompendiumEntryCommand(_campaign.Id, entryId, null, locale), Token)
            .AsTask();

    private Task<StatblockResponse> UpdateAsync(StatblockResponse statblock, string data, string? baseEntryId = null, string? stateVersion = null) =>
        new UpdateStatblockCommandHandler(_context.Statblocks, _context.StatblockMigrator(_engine), Access, Rules, Bases, _context.Policy, _context.Clock)
            .Handle(
                new UpdateStatblockCommand(
                    StatblockId.From(statblock.Id),
                    statblock.Name,
                    data,
                    statblock.Notes,
                    baseEntryId ?? statblock.BaseEntryId,
                    statblock.BaseStatblockId is { } id ? StatblockId.From(id) : null,
                    stateVersion),
                Token)
            .AsTask();

    private Task<StatblockId> DeleteAsync(StatblockResponse statblock) =>
        new DeleteStatblockCommandHandler(_context.Statblocks, Access, _context.Policy, _context.Clock)
            .Handle(new DeleteStatblockCommand(StatblockId.From(statblock.Id)), Token)
            .AsTask();

    private Task<StatblockResponse> RestoreAsync(StatblockResponse statblock) =>
        new RestoreStatblockCommandHandler(_context.Statblocks, _context.StatblockMigrator(_engine), Access, _context.Policy, _context.Clock)
            .Handle(new RestoreStatblockCommand(StatblockId.From(statblock.Id)), Token)
            .AsTask();

    private Task<StatblockResponse> GetAsync(StatblockResponse statblock) =>
        new GetStatblockQueryHandler(_context.Statblocks, Access, _context.StatblockMigrator(_engine), _context.Policy)
            .Handle(new GetStatblockQuery(StatblockId.From(statblock.Id)), Token)
            .AsTask();

    private Task<IReadOnlyList<StatblockResponse>> ListAsync() =>
        new ListCampaignStatblocksQueryHandler(_context.Campaigns, _context.Statblocks, _context.StatblockMigrator(_engine), _context.Policy)
            .Handle(new ListCampaignStatblocksQuery(_campaign.Id), Token)
            .AsTask();

    private async Task<StatblockViewResponse> DescribeAsync(StatblockResponse statblock) =>
        Assert.Single(await new DescribeStatblocksQueryHandler(_context.Statblocks, Access, Rules, Resolver, _context.Policy)
            .Handle(new DescribeStatblocksQuery([StatblockId.From(statblock.Id)]), Token));

    private async Task RateAsync(params EncounterOpponent[] opponents) =>
        await new RateEncounterQueryHandler(
                _context.Campaigns,
                _context.RulePluginSelection,
                _context.OpponentLoader(_engine),
                _context.CharacterRuleEngine(_engine),
                _context.Policy)
            .Handle(new RateEncounterQuery(_campaign.Id, [1], opponents), Token);
}
