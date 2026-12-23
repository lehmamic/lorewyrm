using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Queries.DescribeEntryRolls;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class DescribeEntryRollsTests : IAsyncLifetime
{
    private const string FrostVeil = "dnd-2024:spell:frost-veil";

    private const string SaveDescription =
        """[{"id":"save","type":"save","difficulty":13,"stat":"CON","onSuccess":"half","text":"DC 13 CON"}]""";

    private static readonly JsonElement Character = ParseJson(
        """{"systemId":"dnd-2024","level":3,"values":{"wis":16},"choices":{},"entries":[{"id":"dnd-2024:class:fighter"}]}""");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    public async ValueTask InitializeAsync()
    {
        var import = new ImportContentPackCommandHandler(
            _context.Compendium,
            _context.BookContent,
            _context.ContentPacks,
            _context.Images,
            _context.RuleSystems,
            _context.Clock);
        foreach (var name in new[] { SampleContentPack.Dnd, SampleContentPack.Mausritter })
        {
            var sample = SampleContentPack.Load(name);
            await import.Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        }
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task DescribesTheRollsOfAnEntryWithTheLatestPluginWithoutACampaign()
    {
        _context.Has(Plugin("1.0.0"));
        _context.Has(Plugin("1.2.0", script: "definePlugin({ latest: true });"));
        Returns(SaveDescription);

        var rolls = await Handler().Handle(new DescribeEntryRollsQuery(FrostVeil), Token);

        var save = Assert.Single(rolls);
        Assert.Equal(("save", 13, "CON", "half", "DC 13 CON"), (save.Id, save.Difficulty, save.Stat, save.OnSuccess, save.Text));
        await _engine.Received(1).InvokeAsync(
            Arg.Is<RulePluginScript>(script => script.Version == "1.2.0"),
            Arg.Any<IRuleEntrySource>(),
            PluginOperation.DescribeRolls,
            Arg.Is<JsonElement>(input =>
                input.GetProperty("rolls")[0].GetProperty("id").GetString() == "save"
                && Lacks(input, "character")
                && Lacks(input, "options")),
            0,
            "en",
            Token);
    }

    [Fact]
    public async Task PassesTheCharacterAndTheSlotLevelWithTheCampaignPlugin()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        Returns(SaveDescription);

        await Handler().Handle(new DescribeEntryRollsQuery(FrostVeil, Character, campaign.Id, 3, "de"), Token);

        await _engine.Received(1).InvokeAsync(
            Arg.Any<RulePluginScript>(),
            Arg.Any<IRuleEntrySource>(),
            PluginOperation.DescribeRolls,
            Arg.Is<JsonElement>(input =>
                JsonElement.DeepEquals(input.GetProperty("character"), Character)
                && input.GetProperty("options").GetProperty("slotLevel").GetInt32() == 3),
            0,
            "de",
            Token);
    }

    [Fact]
    public async Task ReturnsNothingForAnEntryWithoutRollsWithoutCallingThePlugin()
    {
        _context.Has(Plugin("1.0.0"));

        var rolls = await Handler().Handle(new DescribeEntryRollsQuery("dnd-2024:feat:keen-caster"), Token);

        Assert.Empty(rolls);
        await _engine.DidNotReceiveWithAnyArgs().InvokeAsync(default!, default!, default!, default, default, default!, Token);
    }

    [Fact]
    public async Task ReturnsNothingForALockedBookEntryWithoutCallingThePlugin()
    {
        _context.Has(Plugin("1.0.0"));

        var rolls = await Handler().Handle(new DescribeEntryRollsQuery("dnd-2024:monster:cave-toad"), Token);

        Assert.Empty(rolls);
        await _engine.DidNotReceiveWithAnyArgs().InvokeAsync(default!, default!, default!, default, default, default!, Token);
    }

    [Fact]
    public async Task FailsForAnUnknownEntry() =>
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await Handler().Handle(new DescribeEntryRollsQuery("dnd-2024:spell:unknown"), Token));

    [Fact]
    public async Task RejectsAnEntryOfAnotherSystemThanTheCampaign()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));

        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await Handler().Handle(new DescribeEntryRollsQuery("mausritter:item:twig-spear", CampaignId: campaign.Id), Token));
    }

    [Fact]
    public async Task AnEntryOfAnotherSystemReadInACampaignUsesItsOwnLatestPlugin()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));

        var exception = await Record.ExceptionAsync(async () => await Handler().Handle(
            new DescribeEntryRollsQuery("mausritter:item:twig-spear", CampaignId: campaign.Id, AllowOtherSystem: true), Token));

        Assert.DoesNotContain("belongs to", exception?.Message ?? string.Empty, StringComparison.Ordinal);
    }

    [Fact]
    public async Task DescribesTheRollsOfABookEntryOnlyInACampaignWithTheBook()
    {
        var campaign = OwnCampaign();
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _context.Has(Plugin("1.0.0"));
        Returns(SaveDescription);

        var inCampaign = await Handler().Handle(
            new DescribeEntryRollsQuery("dnd-2024:monster:cave-toad", CampaignId: campaign.Id), Token);
        var without = await Handler().Handle(new DescribeEntryRollsQuery("dnd-2024:monster:cave-toad"), Token);

        Assert.Single(inCampaign);
        Assert.Empty(without);
    }

    [Fact]
    public async Task RejectsACharacterOfAnotherSystem()
    {
        _context.Has(Plugin("1.0.0"));
        var foreign = ParseJson(Character.GetRawText().Replace("\"systemId\":\"dnd-2024\"", "\"systemId\":\"mausritter\"", StringComparison.Ordinal));

        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await Handler().Handle(new DescribeEntryRollsQuery(FrostVeil, foreign), Token));
    }

    [Fact]
    public async Task StrangersCannotUseTheCampaignPlugin()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await Handler().Handle(new DescribeEntryRollsQuery(FrostVeil, CampaignId: campaign.Id), Token));
    }

    private static bool Lacks(JsonElement input, string property) => !input.TryGetProperty(property, out _);

    private void Returns(string result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DescribeRolls, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(ParseJson(result));

    private Campaign OwnCampaign()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        return _context.Has(CampaignFactory.Start(world, _context.SignedIn));
    }

    private DescribeEntryRollsQueryHandler Handler() =>
        new(_context.Compendium, _context.SourceAccess, _context.Campaigns, _context.RulePlugins, _context.CharacterRuleEngine(_engine), _context.Policy);
}
