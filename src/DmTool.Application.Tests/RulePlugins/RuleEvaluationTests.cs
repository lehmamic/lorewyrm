using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Queries.DeriveStats;
using DmTool.Application.RulePlugins.Queries.ResolveRoll;
using DmTool.Domain.Campaigns;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class RuleEvaluationTests
{
    private static readonly JsonElement Character = ParseJson(
        """{"systemId":"dnd-2024","level":1,"values":{"str":16},"choices":{},"entries":[{"id":"dnd-2024:class:fighter"}]}""");

    private static readonly JsonElement Roll = ParseJson(
        """{"roll":{"id":"athletics","type":"check","stat":"str"}}""");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    [Fact]
    public async Task DerivesStatsWithTheResolvedPluginAndItsPack()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        _context.Has(Plugin("1.1.0", script: "definePlugin({ newer: true });"));
        Returns(PluginOperation.DeriveStats, """{"values":{"armorClass":12},"resources":{"hitPoints":{"max":12}}}""");

        var result = await DeriveHandler().Handle(new DeriveStatsQuery(campaign.Id, Character, "de"), Token);

        Assert.Equal("dnd-2024", result.PluginId);
        Assert.Equal("1.1.0", result.Version);
        Assert.Equal(12, result.Result.GetProperty("values").GetProperty("armorClass").GetInt32());
        await _engine.Received(1).InvokeAsync(
            Arg.Is<RulePluginScript>(script => script.Version == "1.1.0" && script.Source.Contains("newer")),
            Arg.Is<IRuleEntrySource>(entries => entries.Find("dnd-2024:class:fighter") != null),
            PluginOperation.DeriveStats,
            Arg.Any<JsonElement>(),
            0,
            "de",
            Token);
    }

    [Fact]
    public async Task ResolvesARollWithTheSeed()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        Returns(
            PluginOperation.ResolveRoll,
            """{"type":"check","total":17,"dice":[{"sides":20,"value":14,"kept":true}],"outcome":"success"}""");

        var result = await RollHandler().Handle(new ResolveRollQuery(campaign.Id, Roll, 42), Token);

        Assert.Equal(17, result.Result.GetProperty("total").GetInt32());
        await _engine.Received(1).InvokeAsync(
            Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.ResolveRoll, Arg.Any<JsonElement>(), 42, "en",
            Token);
    }

    [Fact]
    public async Task RejectsAResultThatIsNoDerivedStats()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        Returns(PluginOperation.DeriveStats, """{"values":{"armorClass":12.5}}""");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(async () =>
            await DeriveHandler().Handle(new DeriveStatsQuery(campaign.Id, Character), Token));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.Contains("INVALID_RESULT", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAnInvalidCharacter()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));

        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await DeriveHandler().Handle(new DeriveStatsQuery(campaign.Id, ParseJson("""{"systemId":"dnd-2024"}""")), Token));
    }

    [Fact]
    public async Task RejectsACharacterOfAnotherSystem()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        var foreign = ParseJson(Character.GetRawText().Replace("\"systemId\":\"dnd-2024\"", "\"systemId\":\"mausritter\"", StringComparison.Ordinal));

        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await DeriveHandler().Handle(new DeriveStatsQuery(campaign.Id, foreign), Token));
    }

    [Fact]
    public async Task FailsClearlyWhenNoPluginIsInstalled()
    {
        var exception = await Assert.ThrowsAsync<RulePluginMissingException>(async () =>
            await DeriveHandler().Handle(new DeriveStatsQuery(OwnCampaign().Id, Character), Token));

        Assert.Contains("No rule plugin for dnd-2024", exception.Message, StringComparison.Ordinal);
    }

    private void Returns(string operation, string result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(), Arg.Any<int>(),
                Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(ParseJson(result));

    private Campaign OwnCampaign()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        return _context.Has(CampaignFactory.Start(world, _context.SignedIn));
    }

    private DeriveStatsQueryHandler DeriveHandler() => new(_context.Campaigns, _context.RulePluginSelection, _context.CharacterRuleEngine(_engine), _context.Policy);

    private ResolveRollQueryHandler RollHandler() => new(_context.Campaigns, _context.RulePluginSelection, _context.CharacterRuleEngine(_engine), _context.Policy);
}
