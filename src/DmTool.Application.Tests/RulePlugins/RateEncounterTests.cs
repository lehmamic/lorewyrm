using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins.Queries.RateEncounter;
using DmTool.Domain.Campaigns;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class RateEncounterTests : IAsyncLifetime
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    public async ValueTask InitializeAsync()
    {
        var import = new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns);
        foreach (var name in new[] { SampleContentPack.Dnd, SampleContentPack.Mausritter })
        {
            var sample = SampleContentPack.Load(name);
            await import.Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        }

        _context.Has(Plugin("1.0.0"));
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task SendsThePartyAndTheDataOfTheOpponentsToThePlugin()
    {
        var campaign = OwnCampaign();
        JsonElement sent = default;
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.Difficulty,
                Arg.Do<JsonElement>(input => sent = input.Clone()), 0, "de", Token)
            .Returns(ParseJson("""{"rating":"low","value":100,"thresholds":{"low":200,"moderate":300,"high":400}}"""));

        var difficulty = await Handler().Handle(
            new RateEncounterQuery(campaign.Id, [1, 3], [new EncounterOpponent(CaveToad, 2)], "de"), Token);

        Assert.Equal(("low", 100), (difficulty.Rating, difficulty.Value));
        Assert.Equal(
            [("low", 200), ("moderate", 300), ("high", 400)],
            difficulty.Thresholds.Select(threshold => (threshold.Rating, threshold.Value)));
        Assert.Equal([1, 3], sent.GetProperty("party").EnumerateArray().Select(member => member.GetProperty("level").GetInt32()));
        var opponent = Assert.Single(sent.GetProperty("opponents").EnumerateArray());
        Assert.Equal((CaveToad, 2), (opponent.GetProperty("entry").GetString(), opponent.GetProperty("quantity").GetInt32()));
        Assert.Equal("1/4", opponent.GetProperty("data").GetProperty("cr").GetString());
    }

    [Theory]
    [InlineData(true, "Cave Toad")]
    [InlineData(false, "Pack Toad")]
    public async Task ThePluginReadsTheOpenLayerAndOtherwiseItsOwnPack(bool isOpen, string name)
    {
        _context.Has(Plugin(
            "1.1.0", pack: $$$"""{"entries":[{"id":"{{{CaveToad}}}","type":"monster","name":{"en":"Pack Toad"}}]}"""));
        if (!isOpen)
        {
            _context.SourceAccess.UnlockedBooks.Clear();
        }

        JsonElement? seen = null;
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs(call =>
        {
            seen = call.Arg<IRuleEntrySource>().Find(CaveToad);
            return ParseJson("""{"rating":"low","value":100}""");
        });

        await Handler().Handle(new RateEncounterQuery(OwnCampaign().Id, [1], []), Token);

        Assert.Equal(name, seen!.Value.GetProperty("name").GetProperty("en").GetString());
    }

    [Fact]
    public async Task RejectsAnUnknownOpponent()
    {
        var exception = await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Handler().Handle(
            new RateEncounterQuery(OwnCampaign().Id, [1], [new EncounterOpponent("dnd-2024:monster:unknown", 1)]), Token));

        Assert.Contains("dnd-2024:monster:unknown", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAnOpponentFromALockedBook()
    {
        _context.SourceAccess.UnlockedBooks.Clear();

        var exception = await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Handler().Handle(
            new RateEncounterQuery(OwnCampaign().Id, [1], [new EncounterOpponent(CaveToad, 1)]), Token));

        Assert.Contains(CaveToad, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAnOpponentOfAnotherSystem() =>
        await Assert.ThrowsAsync<InvalidInputException>(async () => await Handler().Handle(
            new RateEncounterQuery(OwnCampaign().Id, [1], [new EncounterOpponent("mausritter:item:twig-spear", 1)]), Token));

    [Theory]
    [InlineData(0, 1)]
    [InlineData(1, 0)]
    [InlineData(1, 1001)]
    public async Task RejectsAnInvalidPartyOrQuantity(int partySize, int quantity) =>
        await Assert.ThrowsAsync<InvalidInputException>(async () => await Handler().Handle(
            new RateEncounterQuery(OwnCampaign().Id, [.. Enumerable.Repeat(1, partySize)], [new EncounterOpponent(CaveToad, quantity)]),
            Token));

    private Campaign OwnCampaign()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        return _context.Has(CampaignFactory.Start(world, _context.SignedIn));
    }

    private RateEncounterQueryHandler Handler() =>
        new(
            _context.Campaigns,
            _context.RulePluginSelection,
            _context.OpponentLoader(_engine),
            _context.CharacterRuleEngine(_engine),
            _context.Policy);
}
