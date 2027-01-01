using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterPlay;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.RefreshCharacterCalculation;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCampaignCharacter;
using DmTool.Application.Characters.Commands.StartCharacter;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Application.Characters.Commands.StartNpcCharacter;
using DmTool.Application.Characters.Commands.StartOwnCharacter;
using DmTool.Application.Characters.Commands.TransferCharacter;
using DmTool.Application.Characters.Queries.GetCharacterRulePlugin;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterStateVersionTests
{
    private const string Surveyor = "dnd-2024:background:surveyor";
    private const string State =
        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"dnd-2024:background:surveyor"}]}""";

    private const string WorkflowPack =
        """
        {
          "entries": [],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] },
            { "id": "change", "kind": "custom", "label": { "en": "Change" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] }
          ]
        }
        """;

    private static readonly PluginVersion Former = PluginVersion.From("0.9.5");
    private static readonly ContentPackId Sample = ContentPackId.From(ContentPackFactory.Sample);

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _user = UserId.New();
    private readonly Campaign _campaign;
    private readonly Campaign _target;

    public CharacterStateVersionTests()
    {
        var world = _context.Has(WorldFactory.Own(_user));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _user), CampaignMembers.StartedBy(_user)));
        _target = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _user, "Second Table"), CampaignMembers.StartedBy(_user)));
        _context.Has(Plugin("1.0.0", pack: WorkflowPack, api: "1.3"));
        _context.Has(Plugin("1.1.0", pack: WorkflowPack, api: "1.4"));
        _context.SignedIn = _user;
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor));
        Answer(PluginOperation.ValidateStep, "[]");
        Answer(PluginOperation.DeriveStats, """{"values":{}}""");
        Answer(PluginOperation.DescribeRolls, "[]");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ANewCharacterHasTheVersionThatBuiltItsState()
    {
        await new StartCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterRules, _context.CharacterResponses, _context.CurrentUser, _context.Policy, _context.Clock)
            .Handle(new StartCharacterCommand(_campaign.Id, "create"), Token);
        await new StartOwnCharacterCommandHandler(
                _context.Characters, _context.CharacterRules, _context.RuleSystems, _context.CharacterResponses, _context.CurrentUser, _context.Clock)
            .Handle(new StartOwnCharacterCommand("dnd-2024"), Token);
        await new StartCampaignCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterRules, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new StartCampaignCharacterCommand(_campaign.Id, null), Token);
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person));
        await new StartNpcCharacterCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.Characters,
                _context.CharacterRules,
                _context.CharacterResponses,
                _context.Policy,
                _context.Readers,
                _context.Clock)
            .Handle(new StartNpcCharacterCommand(npc.Id), Token);

        Assert.Equal(["1.1.0", "1.1.0", "1.1.0", "1.1.0"], _context.Characters.All.Select(character => character.StateVersion.Value));
    }

    [Fact]
    public async Task AWorkflowStartsWithTheVersionOfTheServer()
    {
        var character = Finished();

        await StartWorkflowAsync(character);

        Assert.Equal("1.1.0", character.StateVersion.Value);
    }

    [Fact]
    public async Task ADraftIsSavedAfterTheCharacterReachedTheVersionOfTheServer()
    {
        var character = Draft();

        await SaveAsync(character, stateVersion: null);

        Assert.Equal("1.1.0", character.StateVersion.Value);
    }

    [Fact]
    public async Task AnEditBasedOnAnOlderVersionIsRefused()
    {
        var character = Draft();

        await Assert.ThrowsAsync<ConflictException>(() => SaveAsync(character, Former.Value));

        Assert.Equal("1.1.0", (await SaveAsync(character, "1.1.0")).StateVersion);
    }

    [Fact]
    public async Task AWorkflowIsCompletedWithTheVersionOfTheServer()
    {
        var character = Draft();

        await new CompleteCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(character.Id, "en"), Token);

        Assert.Equal(("1.1.0", "1.1.0"), (character.StateVersion.Value, character.Calculation!.PluginVersion));
    }

    [Fact]
    public async Task PlayValuesAreSavedAfterTheCharacterReachedTheVersionOfTheServer()
    {
        var character = Finished();

        await new ChangeCharacterPlayCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.EntryReplacementCatalog, _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterPlayCommand(character.Id, """{"notes":"Hurt"}"""), Token);

        Assert.Equal("1.1.0", character.StateVersion.Value);
    }

    [Fact]
    public async Task ATransferredCopyHasTheVersionOfItsMigratedSource()
    {
        var character = Finished();

        var copy = await new TransferCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterLoader(_engine), _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new TransferCharacterCommand(character.Id, _target.Id), Token);

        Assert.Equal("1.1.0", _context.Characters.All.Single(known => known.Id.Value == copy.Id).StateVersion.Value);
    }

    [Fact]
    public async Task ACalculationNamesTheUsedPacksAndIsOutdatedByANewVersionOfThem()
    {
        await InstallPacksAsync("1.1.0");
        AskFor(Surveyor);
        var character = Finished();

        await RefreshAsync(character);

        Assert.Equal(new Dictionary<ContentPackId, string> { [Sample] = "1.1.0" }, character.Calculation!.ContentPacks);
        Assert.False(await IsOutdatedAsync(character));

        await InstallPacksAsync("1.1.1");
        Assert.True(await IsStaleAsync(character));

        await RefreshAsync(character);
        Assert.Equal("1.1.1", character.Calculation.ContentPacks![Sample]);
        Assert.False(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ADevelopmentPackOverwrittenDuringTheCalculationMakesItOutdated()
    {
        await InstallPacksAsync("1.1.0-dev.1");
        AskFor(Surveyor);
        var startedAt = _context.Clock.Now;
        _engine
            .When(engine => engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DeriveStats, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>()))
            .Do(_ => _context.Clock.Advance(Duration.FromSeconds(2)));
        var character = Finished();

        await RefreshAsync(character);

        Assert.Equal(startedAt, character.Calculation!.CalculatedAt);
        Assert.False(await IsOutdatedAsync(character));

        await _context.ContentPacks.SaveAsync(
            ContentPackFactory.Pack("1.1.0-dev.1", importedAt: startedAt + Duration.FromSeconds(1)), Token);
        Assert.True(await IsStaleAsync(character));
    }

    [Fact]
    public async Task EntriesAskedForOnlyByTheRollsCountToo()
    {
        await InstallPacksAsync("1.1.0");
        AskFor(Surveyor, PluginOperation.DescribeRolls, "[]");
        var character = Finished();

        await RefreshAsync(character);

        Assert.Equal([Sample], character.Calculation!.ContentPacks!.Keys);
    }

    [Fact]
    public async Task WithALockedOptionTheOldCalculationStaysWithItsPacks()
    {
        await InstallPacksAsync("1.1.0");
        AskFor(Surveyor);
        var character = Finished();
        await RefreshAsync(character);
        var calculation = character.Calculation;
        await InstallPacksAsync("1.1.1");
        _context.SourceAccess.UnlockedBooks.Clear();

        await RefreshAsync(character);

        Assert.Same(calculation, character.Calculation);
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ACalculationThatUsedNoPackIsOutdatedAfterAPackWasRetired()
    {
        var character = Finished();
        character.RecordCalculation(new CharacterCalculation(
            "1.1.0",
            _context.Clock.Now,
            "{}",
            new Dictionary<string, string>(),
            new Dictionary<ContentPackId, string>(),
            new Dictionary<CompendiumEntryId, UsedEntry>()));
        Assert.False(await IsOutdatedAsync(character));

        await _context.ContentPacks.SaveAsync(
            ContentPackFactory.Pack("1.0.0", "dnd-2024-other").Retire(_context.Clock.Now + Duration.FromSeconds(1)), Token);

        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ACalculationWithoutPackVersionsIsMadeAgainOnTheNextRead()
    {
        var character = Finished();
        character.RecordCalculation(new CharacterCalculation(
            "1.1.0", WorldFactory.CreatedAt, "{}", new Dictionary<string, string>()));

        Assert.False(await IsOutdatedAsync(character));

        Assert.Empty(character.Calculation!.ContentPacks!);
    }

    [Fact]
    public async Task AnotherOrderOfTheBooksMakesOnlyAnAffectedCalculationOutdated()
    {
        await InstallPacksAsync("1.1.0");
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0", "almanac"), Token);
        _context.Compendium.Seed(Reprinted(Surveyor));
        AskFor(Surveyor);
        _context.SourceAccess.Order = [CompendiumEntryFactory.Book, "almanac"];
        var character = Finished();
        await RefreshAsync(character);
        Assert.Equal(new UsedEntry(Sample), character.Calculation!.UsedEntries![CompendiumEntryId.From(Surveyor)]);
        Assert.False(await IsOutdatedAsync(character));

        _context.SourceAccess.Order = ["almanac", CompendiumEntryFactory.Book];
        Assert.True(await IsOutdatedAsync(character));

        await RefreshAsync(character);
        Assert.Equal("almanac", character.Calculation.UsedEntries![CompendiumEntryId.From(Surveyor)].PackId.Value);
        Assert.False(await IsOutdatedAsync(character));

        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor, "almanac", [new EntrySource("almanac", SourceKind.Book, 1)]));
        _context.SourceAccess.Order = [CompendiumEntryFactory.Book, "almanac"];
        Assert.False(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ACalculationWithABookTheViewerDoesNotHaveIsNotOutdatedForThem()
    {
        await InstallPacksAsync("1.1.0");
        _context.Compendium.Seed(Reprinted(Surveyor));
        AskFor(Surveyor);
        _context.SourceAccess.Order = [CompendiumEntryFactory.Book, "almanac"];
        var character = Finished();
        await RefreshAsync(character);

        _context.SourceAccess.Order = ["almanac"];

        Assert.False(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ABookOnlyTheGameMasterOwnsDoesNotMakeTheCalculationOfAPlayerOutdated()
    {
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0", "dnd-2024-srd"), Token);
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            Surveyor,
            CompendiumEntryFactory.SrdLayer(),
            CompendiumEntryFactory.Layer("almanac", [new EntrySource("almanac", SourceKind.Book, 1)], data: """{"level":1}""")));
        AskFor(Surveyor);
        var player = UserId.New();
        var character = FinishedByPlayer(player);
        _context.SignedIn = player;
        await RefreshAsync(character);
        Assert.Equal("dnd-2024-srd", character.Calculation!.UsedEntries![CompendiumEntryId.From(Surveyor)].PackId.Value);
        _context.SourceAccess.OwnBooks = ["almanac"];

        _context.SignedIn = _user;
        Assert.False(await IsOutdatedAsync(character));

        _context.SignedIn = player;
        Assert.True(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task AnotherOrderOfTheBooksMakesTheCalculationOfAPlayerOutdatedForTheGameMasterToo()
    {
        await InstallPacksAsync("1.1.0");
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0", "almanac"), Token);
        _context.Compendium.Seed(Reprinted(Surveyor));
        AskFor(Surveyor);
        _context.SourceAccess.Order = [CompendiumEntryFactory.Book, "almanac"];
        var character = FinishedByPlayer(UserId.New());
        await RefreshAsync(character);
        Assert.False(await IsOutdatedAsync(character));

        _context.SourceAccess.Order = ["almanac", CompendiumEntryFactory.Book];
        Assert.True(await IsOutdatedAsync(character));

        await RefreshAsync(character);
        Assert.False(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ACalculationWithPartsOfTheSrdIsMadeAgainWhenTheSrdChanges()
    {
        await InstallPacksAsync("1.1.0");
        var srd = CompendiumEntryFactory.SrdLayer(rolls: "[1]");
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0", srd.PackId.Value), Token);
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(Surveyor, CompendiumEntryFactory.Layer(), srd));
        AskFor(Surveyor);
        _context.SourceAccess.Order = [CompendiumEntryFactory.Book];
        var character = Finished();
        character.RecordCalculation(new CharacterCalculation(
            "1.1.0",
            WorldFactory.CreatedAt,
            "{}",
            new Dictionary<string, string>(),
            new Dictionary<ContentPackId, string> { [Sample] = "1.1.0" },
            new Dictionary<CompendiumEntryId, UsedEntry> { [CompendiumEntryId.From(Surveyor)] = new(Sample) }));
        Assert.True(await IsOutdatedAsync(character));

        await RefreshAsync(character);
        Assert.Equal(new UsedEntry(Sample, srd.PackId), character.Calculation!.UsedEntries![CompendiumEntryId.From(Surveyor)]);
        Assert.False(await IsOutdatedAsync(character));

        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.1", srd.PackId.Value), Token);
        Assert.True(await IsStaleAsync(character));

        await RefreshAsync(character);
        Assert.False(await IsOutdatedAsync(character));
    }

    [Fact]
    public async Task ACalculationWithoutItsEntriesIsMadeAgainOnce()
    {
        var character = Finished();
        character.RecordCalculation(new CharacterCalculation(
            "1.1.0", WorldFactory.CreatedAt, "{}", new Dictionary<string, string>(), new Dictionary<ContentPackId, string>()));
        Assert.True(await IsStaleAsync(character));

        await RefreshAsync(character);

        Assert.False(await IsOutdatedAsync(character));
    }

    private static CompendiumEntry Reprinted(string id) =>
        CompendiumEntryFactory.Layered(
            id,
            CompendiumEntryFactory.Layer(),
            CompendiumEntryFactory.Layer("almanac", [new EntrySource("almanac", SourceKind.Book, 1)], data: """{"level":1}"""));

    private static PluginCompatibility? Client(string? api) =>
        api is null ? null : new PluginCompatibility([ApiVersion.From(api)]);

    private Character FinishedByPlayer(UserId player)
    {
        _context.Has(CampaignFactory.With(
            _campaign, CampaignMembers.StartedBy(_user).With(player, CampaignRole.Player)));
        var character = Draft(player);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        return character;
    }

    private Character Draft(UserId? owner = null)
    {
        var character = Character.Start(
            _campaign.Id, owner ?? _user, RuleSystemCatalog.DnD2024, "create", "class", State, Former, WorldFactory.CreatedAt);
        character.SaveDraft("class", State, "Mira", WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private Character Finished()
    {
        var character = Draft();
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        return character;
    }

    private Task InstallPacksAsync(string version) =>
        _context.ContentPacks.SaveAsync(ContentPackFactory.Pack(version), Token);

    private void Answer(string operation, string result, string? asksFor = null) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                if (asksFor is not null)
                {
                    call.Arg<IRuleEntrySource>().Find(asksFor);
                }

                return ParseJson(result);
            });

    private void AskFor(
        string entry, string operation = PluginOperation.DeriveStats, string result = """{"values":{}}""") =>
        Answer(operation, result, entry);

    private async Task<CharacterResponse> SaveAsync(Character character, string? stateVersion) =>
        await new SaveCharacterDraftCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.EntryReplacementCatalog, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new SaveCharacterDraftCommand(character.Id, "class", State, "Mira", stateVersion), Token);

    private async Task<CharacterResponse> StartWorkflowAsync(Character character) =>
        await new StartCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new StartCharacterWorkflowCommand(character.Id, "change"), Token);

    private async Task<CharacterResponse> RefreshAsync(Character character) =>
        await new RefreshCharacterCalculationCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy)
            .Handle(new RefreshCharacterCalculationCommand(character.Id), Token);

    // Without a read, which would calculate the values again
    private async Task<bool> IsStaleAsync(Character character) =>
        character.Calculation!.IsOutdated(
            (await _context.CharacterRules.ResolveAsync(RuleSystemCatalog.DnD2024, Token)).Plugin!,
            await _context.ContentPacks.ListAsync(Token));

    private async Task<bool> IsOutdatedAsync(Character character) =>
        (await new GetCharacterRulePluginQueryHandler(
                _context.CharacterLoader(_engine), _context.ContentPacks, _context.CharacterOptions, _context.CharacterRules, _context.CharacterAccess, _context.Policy)
            .Handle(new GetCharacterRulePluginQuery(character.Id), Token)).IsCalculationOutdated;
}
