using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Queries.DescribeCharacterRolls;
using DmTool.Domain;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class RollDescriptionTests
{
    private static readonly JsonElement Character = ParseJson(
        """{"systemId":"dnd-2024","level":1,"values":{"str":16},"choices":{},"entries":[{"id":"dnd-2024:class:fighter"}]}""");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    [Fact]
    public async Task DescribesTheRollsOfACharacter()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        Returns(
            """
            [{"id":"longsword","type":"attack","label":"Longsword","dice":"1d20+5","modifier":5,"text":"1d20+5",
              "damage":[{"id":"longsword-damage","type":"damage","dice":"1d8+3","modifier":3,"damageType":"slashing","text":"1d8+3 slashing"}]},
             {"id":"save-dex","type":"save","difficulty":13,"stat":"DEX","onSuccess":"half","text":"DC 13 DEX",
              "circumstance":{"tone":"unfavorable","label":"Disadvantage","short":"D","reason":"No training with Leather Armor"}}]
            """);

        var rolls = await Handler().Handle(new DescribeCharacterRollsQuery(campaign.Id, Character, "de"), Token);

        Assert.Equal(["longsword", "save-dex"], rolls.Select(roll => roll.Id));
        Assert.Equal(("Longsword", "1d20+5", 5, "1d20+5"), (rolls[0].Label, rolls[0].Dice, rolls[0].Modifier, rolls[0].Text));
        var damage = Assert.Single(rolls[0].Damage);
        Assert.Equal(("damage", "slashing", "1d8+3 slashing"), (damage.Type, damage.DamageType, damage.Text));
        Assert.Equal((13, "DEX", "half", (int?)null), (rolls[1].Difficulty, rolls[1].Stat, rolls[1].OnSuccess, rolls[1].Modifier));
        Assert.Empty(rolls[1].Damage);
        Assert.Null(rolls[0].Circumstance);
        Assert.Equal(
            new RollCircumstanceResponse("unfavorable", "Disadvantage", "D", "No training with Leather Armor"),
            rolls[1].Circumstance);
        await _engine.Received(1).InvokeAsync(
            Arg.Any<RulePluginScript>(),
            Arg.Any<IRuleEntrySource>(),
            PluginOperation.DescribeRolls,
            Arg.Is<JsonElement>(input => JsonElement.DeepEquals(input.GetProperty("character"), Character) && Lacks(input, "rolls")),
            0,
            "de",
            Token);
    }

    [Fact]
    public async Task TellsWhichDamageReplacesTheFirst()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        Returns(
            """
            [{"id":"maul","type":"attack","text":"1d20+5",
              "damage":[{"id":"one-hand","type":"damage","text":"1d8+3"},
                        {"id":"two-hands","type":"damage","text":"1d10+3","alternative":true}]}]
            """);

        var rolls = await Handler().Handle(new DescribeCharacterRollsQuery(campaign.Id, Character), Token);

        Assert.Equal([null, true], Assert.Single(rolls).Damage.Select(damage => damage.Alternative));
    }

    [Fact]
    public async Task RejectsACharacterOfAnotherSystem()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        var foreign = ParseJson(Character.GetRawText().Replace("\"systemId\":\"dnd-2024\"", "\"systemId\":\"mausritter\"", StringComparison.Ordinal));

        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await Handler().Handle(new DescribeCharacterRollsQuery(campaign.Id, foreign), Token));
    }

    [Fact]
    public async Task StrangersCannotDescribeRollsInACampaign()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await Handler().Handle(new DescribeCharacterRollsQuery(campaign.Id, Character), Token));
    }

    [Fact]
    public async Task RejectsAResultThatIsNoRollDescription()
    {
        var campaign = OwnCampaign();
        _context.Has(Plugin("1.0.0"));
        Returns("""[{"id":"longsword","type":"attack"}]""");

        var exception = await Assert.ThrowsAsync<RuleEngineException>(async () =>
            await Handler().Handle(new DescribeCharacterRollsQuery(campaign.Id, Character), Token));

        Assert.Equal(RuleEngineFailure.ScriptError, exception.Failure);
        Assert.Contains("INVALID_RESULT", exception.Message, StringComparison.Ordinal);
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

    private DescribeCharacterRollsQueryHandler Handler() => new(_context.Campaigns, _context.RulePluginSelection, _context.CharacterRuleEngine(_engine), _context.Policy);
}
