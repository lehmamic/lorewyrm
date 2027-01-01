using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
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

public sealed class CalculationRepeaterTests
{
    private const string Surveyor = "dnd-2024:background:surveyor";
    private const string State =
        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"dnd-2024:background:surveyor"}]}""";

    private const string Workflows =
        """
        {
          "entries": [],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] }
          ]
        }
        """;

    private static readonly ContentPackId UsedPack = ContentPackId.From("dnd-2024-core");

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _owner = UserId.New();
    private readonly UserId _fellow = UserId.New();
    private readonly Campaign _campaign;
    private int _attempts;
    private bool _isBusy;

    public CalculationRepeaterTests()
    {
        var world = _context.Has(WorldFactory.Own(_owner));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _owner),
            CampaignMembers.StartedBy(_owner).With(_fellow, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: Workflows));
        _context.SignedIn = _owner;
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor));
        Answer(PluginOperation.ValidateStep, _ => "[]");
        Answer(PluginOperation.DescribeRolls, _ => "[]");
        Answer(PluginOperation.DeriveStats, _ =>
        {
            _attempts++;
            return _isBusy
                ? throw new RuleEngineException(
                    RuleEngineFailure.Timeout,
                    new RulePluginScript("dnd-2024", "1.0.0", "1.0", ""),
                    PluginOperation.DeriveStats,
                    "took too long")
                : """{"values":{"hitPoints":136}}""";
        });
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ACalculationThatTimedOutIsRepeatedWhenAFellowPlayerReadsLater()
    {
        var character = Draft();
        _isBusy = true;
        await CompleteAsync(character);
        Assert.NotNull(character.CalculationFailedAt);

        _isBusy = false;
        _context.SignedIn = _fellow;
        _context.Clock.Advance(Duration.FromSeconds(59));
        await ReadAsync(character);
        Assert.Equal(1, _attempts);

        _context.Clock.Advance(Duration.FromSeconds(1));
        var read = await ReadAsync(character);

        Assert.Contains("136", read.Calculation!.Stats, StringComparison.Ordinal);
        Assert.False(read.Calculation.IsMarkedOutdated);
        Assert.Null(read.CalculationFailedAt);
    }

    [Fact]
    public async Task ARepetitionThatFailsAgainWaitsAgain()
    {
        var character = Finished();
        character.RecordFailedCalculation(_context.Clock.Now);
        _isBusy = true;
        _context.Clock.Advance(Character.CalculationRetryPause);

        await ReadAsync(character);
        await ReadAsync(character);

        Assert.Equal((1, _context.Clock.Now), (_attempts, character.CalculationFailedAt!.Value));
        Assert.Null(character.Calculation);
    }

    [Fact]
    public async Task WithAnOptionTheOwnerCannotOpenNothingIsRepeated()
    {
        var character = Finished();
        character.RecordFailedCalculation(_context.Clock.Now);
        var failedAt = _context.Clock.Now;
        _context.Clock.Advance(Character.CalculationRetryPause);
        _context.SourceAccess.UnlockedBooks.Clear();

        await ReadAsync(character);

        Assert.Equal((0, failedAt), (_attempts, character.CalculationFailedAt!.Value));
    }

    [Fact]
    public async Task ASaveMadeDuringTheRepetitionIsKept()
    {
        var character = Finished();
        character.RecordFailedCalculation(_context.Clock.Now);
        _context.Clock.Advance(Character.CalculationRetryPause);
        var meanwhile = new Character(
            character.Id, character.OwnerId, character.RuleSystemId, "Renamed", character.Status, character.State,
            character.Draft, character.StateVersion, character.Assignments, character.Origin,
            character.CreatedForCampaignId, character.CreatedAt, character.UpdatedAt, character.DeletedAt,
            calculationFailedAt: character.CalculationFailedAt);
        _context.Characters.CompetingSaves.Enqueue(meanwhile);

        var read = await ReadAsync(character);

        Assert.Equal("Renamed", read.Name);
        Assert.Contains("136", read.Calculation!.Stats, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ValuesOfAnOlderPluginVersionAreRepeatedOnARead()
    {
        var character = Calculated();
        _context.Has(Plugin("1.1.0", pack: Workflows));

        var read = await ReadAsync(character);

        Assert.Equal((1, "1.1.0"), (_attempts, read.Calculation!.PluginVersion));
    }

    [Fact]
    public async Task ValuesOfAnOlderPackVersionAreRepeatedOnceOnARead()
    {
        var character = Calculated();
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("2.0.0", UsedPack.Value), Token);

        await ReadAsync(character);
        var read = await ReadAsync(character);

        Assert.Equal(1, _attempts);
        Assert.Contains("136", read.Calculation!.Stats, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ACharacterThatWasNeverCalculatedIsCalculatedOnARead()
    {
        var character = Finished();

        var read = await ReadAsync(character);

        Assert.Contains("136", read.Calculation!.Stats, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AStateThatDoesNotFitTheSchemaDoesNotBreakTheRead()
    {
        var character = Finished("""{"systemId":"dnd-2024","level":"one","values":{},"choices":{},"entries":[]}""");

        await ReadAsync(character);

        Assert.Equal((0, _context.Clock.Now), (_attempts, character.CalculationFailedAt!.Value));
        Assert.Equal(1, _context.Characters.UpdateCount);
    }

    private Character Calculated()
    {
        var character = Finished();
        character.RecordCalculation(new CharacterCalculation(
            "1.0.0",
            _context.Clock.Now,
            "{}",
            new Dictionary<string, string>(),
            new Dictionary<ContentPackId, string> { [UsedPack] = CharacterCalculation.MissingPackVersion },
            new Dictionary<CompendiumEntryId, UsedEntry>()));
        return character;
    }

    private async Task<Character> ReadAsync(Character character) =>
        (await _context.CharacterLoader(_engine).LoadForReadAsync(character.Id, _context.Policy, Token)).Character;

    private async Task CompleteAsync(Character character) =>
        await new CompleteCharacterWorkflowCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions, _context.CharacterRuleEngine(_engine), _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(character.Id, "en"), Token);

    private Character Draft(string state = State)
    {
        var character = Character.Start(
            _campaign.Id, _owner, RuleSystemCatalog.DnD2024, "create", "class", state, PluginVersion.From("1.0.0"), WorldFactory.CreatedAt);
        character.SaveDraft("class", state, "Mira", WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private Character Finished(string state = State)
    {
        var character = Draft(state);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        return character;
    }

    private void Answer(string operation, Func<JsonElement, string> answer) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => ParseJson(answer(call.Arg<JsonElement>())));
}
