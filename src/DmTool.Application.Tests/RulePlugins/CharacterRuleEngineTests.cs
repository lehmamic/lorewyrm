using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class CharacterRuleEngineTests
{
    private const string Fighter = "dnd-2024:class:fighter";
    private const string Oath = "dnd-2024:feature:oath";
    private const string Blade = "dnd-2024:weapon:blade";

    private static readonly JsonElement Character = ParseJson(
        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"dnd-2024:class:fighter"}]}""");

    private static readonly SourceAccess WithBook =
        new(new HashSet<BookId> { BookId.Of(RuleSystemCatalog.DnD2024, CompendiumEntryFactory.Book) });

    private readonly HandlerContext _context = new();
    private readonly AskingRuleEngine _engine = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnOpenCompendiumEntryWinsOverThePackAndCarriesItsDescription()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Fighter, name: CompendiumEntryFactory.Text("Warrior"), tags: ["martial"]));
        _engine.Asks(Fighter);

        await DeriveAsync(WithBook);

        var entry = _engine.LastSeen[Fighter]!.Value;
        Assert.Equal("Warrior", entry.GetProperty("name").GetProperty("en").GetString());
        Assert.Equal("martial", entry.GetProperty("tags")[0].GetString());
        Assert.Equal(0, entry.GetProperty("data").GetProperty("level").GetInt32());
        Assert.Equal("Book text.", entry.GetProperty("description").GetProperty("en").GetString());
        Assert.Empty(RulePluginSchemas.Errors("Entry", entry));
    }

    [Fact]
    public async Task ALockedRemovedOrUnknownEntryFallsBackToThePack()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Fighter, name: CompendiumEntryFactory.Text("Warrior")));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Blade));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Oath, removedAt: WorldFactory.CreatedAt));
        _engine.Asks(Fighter, Blade, Oath);

        await DeriveAsync(SourceAccess.OnlyOpen);

        Assert.Equal("Fighter", _engine.LastSeen[Fighter]!.Value.GetProperty("name").GetProperty("en").GetString());
        Assert.Null(_engine.LastSeen[Blade]);
        Assert.Null(_engine.LastSeen[Oath]);
    }

    [Fact]
    public async Task CollectsTheMissesOfAPluginThatThrewAndAsksAgain()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Blade));
        _engine.Asks(Fighter);
        _engine.Requires(Blade);

        await DeriveAsync(WithBook);

        Assert.NotNull(_engine.LastSeen[Blade]);
        Assert.Equal(2, _engine.Calls);
    }

    [Fact]
    public async Task ReportsTheErrorOfThePluginOnceNothingIsMissing()
    {
        _engine.Requires(Blade);

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(WithBook));

        Assert.Equal((RuleEngineFailure.ScriptError, 2), (exception.Failure, _engine.Calls));
    }

    [Fact]
    public async Task DoesNotRepeatACallThatRanIntoALimit()
    {
        _engine.Asks(Fighter);
        _engine.FailsWith = RuleEngineFailure.Timeout;

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(WithBook));

        Assert.Equal((RuleEngineFailure.Timeout, 1), (exception.Failure, _engine.Calls));
    }

    [Fact]
    public async Task StopsAPluginThatNeverStopsAsking()
    {
        _engine.AsksForever = true;

        var exception = await Assert.ThrowsAsync<RuleEngineException>(() => DeriveAsync(WithBook));

        Assert.Equal((RuleEngineFailure.MissingEntry, CharacterRuleSession.MaxRounds), (exception.Failure, _engine.Calls));
    }

    [Fact]
    public async Task SharesTheLoadedEntriesBetweenTheCallsOfASession()
    {
        _engine.Asks(Fighter);
        var session = _context.CharacterRuleEngine(_engine).Open((RuleSystemCatalog.DnD2024, 1), Plugin("1.0.0"), WithBook);

        await DeriveAsync(session);
        await DeriveAsync(session);

        Assert.Equal(3, _engine.Calls);
    }

    [Fact]
    public async Task NamesOnlyThePacksOfTheOpenEntriesItHandedOut()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Fighter, pack: "dnd-2024-core"));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            Blade, pack: "dnd-2024-locked", sources: [new EntrySource("other-book", SourceKind.Book, 1)]));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            Oath, pack: "dnd-2024-removed", removedAt: WorldFactory.CreatedAt));
        _engine.Asks(Fighter, Blade, Oath, "dnd-2024:feature:unknown");
        var session = _context.CharacterRuleEngine(_engine).Open((RuleSystemCatalog.DnD2024, 1), Plugin("1.0.0"), WithBook);
        Assert.Empty(session.UsedPacks);

        await DeriveAsync(session);

        Assert.Equal([ContentPackId.From("dnd-2024-core")], session.UsedPacks);
    }

    [Fact]
    public async Task AResultForTheWholeCampaignUsesOnlyTheBooksOfTheCampaign()
    {
        var campaign = _context.Has(
            CampaignFactory.Start(_context.Has(WorldFactory.Own(_context.SignedIn)), _context.SignedIn));

        await _context.CharacterRuleEngine(_engine).OpenForCampaignAsync(campaign, Plugin("1.0.0"), Token);

        Assert.Equal([SourceScope.Campaign], _context.SourceAccess.CampaignScopes);
    }

    [Fact]
    public void NeedsAnInstalledPlugin() =>
        Assert.Throws<RulePluginMissingException>(() =>
            _context.CharacterRuleEngine(_engine).Open((RuleSystemCatalog.DnD2024, 1), null, WithBook));

    private Task<RuleResultResponse> DeriveAsync(SourceAccess access) =>
        DeriveAsync(_context.CharacterRuleEngine(_engine).Open((RuleSystemCatalog.DnD2024, 1), Plugin("1.0.0"), access));

    private static Task<RuleResultResponse> DeriveAsync(CharacterRuleSession session) =>
        session.InvokeAsync(
            PluginOperation.DeriveStats,
            (RulePluginSchemas.CharacterDraft, Character),
            RulePluginSchemas.DerivedStats,
            0,
            "en",
            Token);
}
