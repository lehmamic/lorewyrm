using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterDetails;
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

public sealed class ChangeCharacterDetailsTests
{
    private const string BookKeepsake = "dnd-2024:keepsake:seal";

    private const string Declared =
        """
        {
          "entries": [],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "person", "label": { "en": "Person" }, "kind": "text", "fields": [
                { "id": "eyes", "label": { "en": "Eyes" }, "section": "looks" },
                { "id": "temper", "label": { "en": "Temper" }, "section": "looks", "options": [
                  { "id": "calm", "label": { "en": "Calm" } }, { "id": "sharp", "label": { "en": "Sharp" } } ] },
                { "id": "story", "label": { "en": "Story" }, "section": "looks", "multiline": true },
                { "id": "motto", "label": { "en": "Motto" }, "section": "looks", "maxLength": 10 },
                { "id": "secret", "label": { "en": "Secret" } }
              ] },
              { "id": "elder", "label": { "en": "Elder" }, "kind": "text", "when": { "value": "level", "min": 5 }, "fields": [
                { "id": "legacy", "label": { "en": "Legacy" }, "section": "looks" }
              ] }
            ] }
          ]
        }
        """;

    private const string State =
        """
        {"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[],
         "data":{"height":180,"details":{"eyes":"Grey","secret":"Kept","temper":"gone"}}}
        """;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly Campaign _campaign;

    public ChangeCharacterDetailsTests()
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
            BookKeepsake, name: CompendiumEntryFactory.Text("Seal"),
            sources: [new EntrySource(CompendiumEntryFactory.Book, SourceKind.Book, null)]));

        Answer(PluginOperation.DeriveStats, """{"values":{"ac":12}}""");
        Answer(PluginOperation.DescribeRolls, "[]");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task WritesOnlyTheSentFieldsAndCalculatesTheCharacterAgain()
    {
        var character = Finished();

        var changed = await ChangeAsync(character, new DetailChange("eyes", "Green"), new DetailChange("story", "Born at sea."));

        var expected = JsonNode.Parse(State)!;
        expected["data"]!["details"]!["eyes"] = "Green";
        expected["data"]!["details"]!["story"] = "Born at sea.";
        AssertState(expected, character);
        Assert.Equal("""{"values":{"ac":12}}""", changed.Calculation!.Stats);
        await _engine.DidNotReceive().InvokeAsync(
            Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.ValidateStep, Arg.Any<JsonElement>(),
            Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  \r\n\t ")]
    public async Task ATextWithoutContentRemovesTheField(string? text)
    {
        var character = Finished();

        await ChangeAsync(character, new DetailChange("eyes", text));

        var details = JsonNode.Parse(character.State!)!["data"]!["details"]!.AsObject();
        Assert.False(details.ContainsKey("eyes"));
        Assert.Equal("Kept", details["secret"]!.GetValue<string>());
    }

    [Fact]
    public async Task ATextIsStoredExactlyAsSent()
    {
        var character = Finished();
        const string text = "  5'11\" tall\r\n\n  and 80 lb \n";

        await ChangeAsync(character, new DetailChange("story", text));

        Assert.Equal(text, DetailOf(character, "story"));
    }

    [Fact]
    public async Task ACharacterWithoutDataGetsTheDetails()
    {
        var character = Finished("""{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[]}""");

        await ChangeAsync(character, new DetailChange("temper", "sharp"));

        Assert.Equal("sharp", DetailOf(character, "temper"));
    }

    [Theory]
    [InlineData("motto", 10)]
    [InlineData("story", 20_000)]
    public async Task ATextMayBeAsLongAsTheMaximumAndNotLonger(string field, int maximum)
    {
        var character = Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAsync(character, new DetailChange(field, new string('a', maximum + 1))));

        Assert.Equal($"The text of the field '{field}' is longer than {maximum} characters.", refused.Message);
        AssertNothingStored(character);
        await ChangeAsync(character, new DetailChange(field, new string('a', maximum)));
        Assert.Equal(maximum, DetailOf(character, field).Length);
    }

    [Fact]
    public async Task TheLengthCountsUtf16UnitsAsTheBrowserDoes()
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAsync(character, new DetailChange("motto", string.Concat(Enumerable.Repeat("\U0001F409", 6)))));
        await ChangeAsync(character, new DetailChange("motto", string.Concat(Enumerable.Repeat("\U0001F409", 5))));
    }

    [Theory]
    [InlineData("nose", "Long", "The character has no field 'nose' that can be changed.")]
    [InlineData("secret", "Told", "The character has no field 'secret' that can be changed.")]
    [InlineData("legacy", "A ring", "The character has no field 'legacy' that can be changed.")]
    [InlineData("temper", "wild", "The field 'temper' has no option 'wild'.")]
    public async Task ARefusedChangeStoresNothingOfTheRequest(string field, string text, string message)
    {
        var character = Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAsync(character, new DetailChange("eyes", "Green"), new DetailChange(field, text)));

        Assert.Equal(message, refused.Message);
        AssertNothingStored(character);
    }

    [Fact]
    public async Task AFieldOfAStepThatAppliesCanBeChanged()
    {
        var character = Finished(State.Replace("\"level\":1", "\"level\":5", StringComparison.Ordinal));

        await ChangeAsync(character, new DetailChange("legacy", "A ring"));

        Assert.Equal("A ring", DetailOf(character, "legacy"));
    }

    [Fact]
    public async Task RefusesNoFieldAndTheSameFieldTwice()
    {
        var character = Finished();

        var empty = await Assert.ThrowsAsync<InvalidInputException>(() => ChangeAsync(character));
        var twice = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChangeAsync(character, new DetailChange("eyes", "Green"), new DetailChange("eyes", null)));

        Assert.Equal("There is no field to change.", empty.Message);
        Assert.Equal("The field 'eyes' is sent twice.", twice.Message);
        AssertNothingStored(character);
    }

    [Fact]
    public async Task AnUnfinishedDeadRetiredHeldOrLevellingCharacterIsRefused()
    {
        var unfinished = Character.Start(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "create", "person", State, StateVersions.Current,
            WorldFactory.CreatedAt);
        await _context.Characters.AddAsync(unfinished, Token);
        var open = Finished();
        open.StartWorkflow("level-up", "learn", State, WorldFactory.CreatedAt);
        var dead = Finished();
        dead.ChangeStatus(CharacterStatus.Dead, WorldFactory.CreatedAt);
        var retired = Finished();
        retired.ChangeStatus(CharacterStatus.Retired, WorldFactory.CreatedAt);
        var held = Finished();
        held.HoldMigration(new MigrationHold(PluginVersion.From("1.0.0"), MigrationHoldReason.Failed, WorldFactory.CreatedAt));

        foreach (var character in (Character[])[unfinished, open, dead, retired, held])
        {
            await Assert.ThrowsAsync<DomainException>(() => ChangeAsync(character, new DetailChange("eyes", "Green")));
        }

        Assert.Equal(0, _context.Characters.UpdateCount);
    }

    [Fact]
    public async Task ALockedBookDoesNotBlockAndKeepsTheFormerCalculation()
    {
        var character = Finished(State.Replace(
            "\"entries\":[]", $$"""
            "entries":[{"id":"{{BookKeepsake}}"}]
            """, StringComparison.Ordinal));
        var former = new CharacterCalculation(
            "1.0.0", WorldFactory.CreatedAt, """{"values":{"ac":9}}""", new Dictionary<string, string>(),
            new Dictionary<ContentPackId, string>(), new Dictionary<CompendiumEntryId, ContentPackId>());
        character.RecordCalculation(former);
        var plugin = Plugin("1.0.0", pack: Declared);

        await ChangeAsync(character, new DetailChange("eyes", "Green"));

        Assert.Equal("Green", DetailOf(character, "eyes"));
        Assert.Equal(former with { ContentPacks = null }, character.Calculation);
        Assert.False(former.IsOutdated(plugin, []));
        Assert.True(character.Calculation!.IsOutdated(plugin, []));
        Assert.Empty(_engine.ReceivedCalls());

        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await ChangeAsync(character, new DetailChange("eyes", "Blue"));
        Assert.Equal("""{"values":{"ac":12}}""", character.Calculation!.Stats);
    }

    [Fact]
    public async Task AParallelChangeOfAnotherFieldIsKept()
    {
        var character = Finished();
        var meanwhile = Copy(character);
        meanwhile.ChangeDetails(
            State.Replace("\"secret\":\"Kept\"", "\"secret\":\"Kept\",\"story\":\"Written meanwhile\"", StringComparison.Ordinal),
            WorldFactory.CreatedAt);
        _context.Characters.CompetingSaves.Enqueue(meanwhile);

        var changed = await ChangeAsync(character, new DetailChange("eyes", "Green"));

        var details = JsonNode.Parse(changed.State!)!["data"]!["details"]!;
        Assert.Equal("Written meanwhile", details["story"]!.GetValue<string>());
        Assert.Equal("Green", details["eyes"]!.GetValue<string>());
    }

    [Fact]
    public async Task TheOwnerAndTheGameMasterChangeThemAndNobodyElse()
    {
        var character = Finished();

        _context.SignedIn = _otherPlayer;
        await Assert.ThrowsAsync<AccessDeniedException>(
            () => ChangeAsync(character, new DetailChange("eyes", "Green")));
        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(
            () => ChangeAsync(character, new DetailChange("eyes", "Green")));

        AssertNothingStored(character);
        _context.SignedIn = _gameMaster;
        await ChangeAsync(character, new DetailChange("eyes", "Green"));
    }

    private Character Finished(string state = State)
    {
        var character = Character.Start(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "create", "person", state, StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft("person", state, "Mira", WorldFactory.CreatedAt);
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

    private static string DetailOf(Character character, string field) =>
        JsonNode.Parse(character.State!)!["data"]!["details"]![field]!.GetValue<string>();

    private static void AssertState(JsonNode expected, Character character) =>
        Assert.True(JsonNode.DeepEquals(expected, JsonNode.Parse(character.State!)), character.State);

    private void AssertNothingStored(Character character)
    {
        AssertState(JsonNode.Parse(State)!, character);
        Assert.Null(character.Calculation);
        Assert.Equal(0, _context.Characters.UpdateCount);
    }

    private void Answer(string operation, string result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(_ => ParseJson(result));

    private async Task<CharacterResponse> ChangeAsync(Character character, params DetailChange[] changes) =>
        await new ChangeCharacterDetailsCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.CharacterCalculator(_engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterDetailsCommand(character.Id, changes), Token);
}
