using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Domain;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Testing;
using NodaTime;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

public sealed class OpenedCharacterMigrationTests
{
    private const string Surveyor = "dnd-2024:background:surveyor";

    private readonly MigrationScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OpeningACharacterMigratesAndKeepsABackup()
    {
        var character = _scenario.Finished();

        var opened = await _scenario.OpenAsync(character);

        Assert.Equal(("1.1.0", null), (opened.StateVersion, opened.MigrationHold));
        Assert.Contains("\"from\":\"1.0.0\"", character.State, StringComparison.Ordinal);
        Assert.DoesNotContain("play", character.State, StringComparison.Ordinal);
        Assert.Equal(MigrationScenario.Play, character.Play);
        Assert.Equal("1.1.0", character.Calculation!.PluginVersion);
        var run = Assert.Single(_scenario.Runs);
        Assert.Equal((MigrationTrigger.Opened, MigrationRunStatus.Completed, 1), (run.Trigger, run.Status, run.Counts!.Migrated));
        var item = Assert.Single(_scenario.Items);
        Assert.Equal((MigrationScenario.State, MigrationScenario.Former), (item.Character!.State, item.Character.StateVersion));
        Assert.Equal(_scenario.Context.Clock.GetCurrentInstant() + MigrationRun.BackupRetention, item.ExpiresAt);
    }

    [Fact]
    public async Task EveryLevelOfACreationIsMigratedInItsPlace()
    {
        _scenario.Engine.DropsStartLevel = true;
        var character = _scenario.Creating(LevelState);
        character.ContinueCreation("change", "class", LevelState(2), WorldFactory.CreatedAt);
        character.ContinueCreation("change", "class", LevelState(3), WorldFactory.CreatedAt);
        character.ReturnToPreviousLevel(WorldFactory.CreatedAt);
        var former = character.Draft!;

        await _scenario.OpenAsync(character);

        Assert.Equal(MigrationScenario.Current, character.StateVersion);
        var migrated = character.Draft!.States.Select(state => JsonNode.Parse(state)!).ToList();
        Assert.Equal([2, 1, 3, 2], migrated.Select(state => (int)state["level"]!));
        Assert.All(migrated, state => Assert.Equal(("1.0.0", 3), ((string)state["data"]!["from"]!, (int)state["startLevel"]!)));
        Assert.Equal(former, Assert.Single(_scenario.Items).Character!.Draft);

        static string LevelState(int level) =>
            $$"""{"systemId":"dnd-2024","level":{{level}},"startLevel":3,"values":{},"choices":{},"entries":[]}""";
    }

    [Fact]
    public async Task AMigratedCharacterIsNotMigratedAgain()
    {
        var character = _scenario.Finished();
        await _scenario.OpenAsync(character);
        _scenario.Engine.Calls.Clear();

        await _scenario.OpenAsync(character);

        Assert.Empty(_scenario.Engine.Calls);
    }

    [Fact]
    public async Task ValuesKeptByAMigrationThatCouldNotDescribeRollsAreCalculatedLater()
    {
        var character = _scenario.Finished();
        character.RecordCalculation(new CharacterCalculation(
            "1.0.0", WorldFactory.CreatedAt, "{}", new Dictionary<string, string>(), new Dictionary<ContentPackId, string>()));
        _scenario.Engine.FailsOn = PluginOperation.DescribeRolls;

        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.Current, true), (character.StateVersion, character.Calculation!.IsMarkedOutdated));

        _scenario.Engine.FailsOn = null;
        _scenario.Context.Clock.Advance(Character.CalculationRetryPause);
        await _scenario.OpenAsync(character);

        Assert.Equal(("1.1.0", false), (character.Calculation!.PluginVersion, character.Calculation.IsMarkedOutdated));
    }

    [Fact]
    public async Task WithoutTheHookOnlyTheVersionMoves()
    {
        _scenario.Engine.Hooks.Clear();
        var character = _scenario.Finished();

        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.Current, MigrationScenario.State), (character.StateVersion, character.State));
        Assert.Empty(_scenario.Runs);
        Assert.Empty(_scenario.Items);
    }

    [Theory]
    [InlineData(PluginOperation.Migrate)]
    [InlineData(PluginOperation.DeriveStats)]
    public async Task AFailureKeepsTheOldStateAndIsNotTriedAgainByOpening(string failing)
    {
        _scenario.Engine.FailsOn = failing;
        var character = _scenario.Finished();

        var opened = await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.State, MigrationScenario.Play), (character.State, character.Play));
        Assert.Equal(("1.0.0", MigrationHoldReason.Failed, "1.1.0"),
            (opened.StateVersion, opened.MigrationHold!.Reason, opened.MigrationHold.TargetVersion));
        Assert.Equal(MigrationOutcome.Failed, Assert.Single(_scenario.Items).Outcome);

        _scenario.Engine.Calls.Clear();
        _scenario.Engine.FailsOn = null;
        await _scenario.OpenAsync(character);
        Assert.Empty(_scenario.Engine.Calls);
    }

    [Fact]
    public async Task TheNextVersionTriesAFailedCharacterAgain()
    {
        _scenario.Engine.FailsOn = PluginOperation.Migrate;
        var character = _scenario.Finished();
        await _scenario.OpenAsync(character);
        _scenario.Engine.FailsOn = null;
        _scenario.Context.Has(Plugin("1.1.1", pack: MigrationScenario.Pack));

        await _scenario.OpenAsync(character);

        Assert.Equal(("1.1.1", null), (character.StateVersion.Value, character.MigrationHold));
    }

    [Fact]
    public async Task LosingThePlayValuesIsAFailure()
    {
        _scenario.Engine.DropsPlay = true;
        var character = _scenario.Finished();

        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationHoldReason.Failed, MigrationScenario.Play), (character.MigrationHold!.Reason, character.Play));
    }

    [Fact]
    public async Task AMigrationThatDropsTheNoteGroupsKeepsTheirTexts()
    {
        _scenario.Engine.ChangesPlay = play => play.Remove("noteGroups");

        var play = await MigratedPlayAsync("""{"notes":"Loose","noteGroups":{"debtors":"Ada","routes":""}}""");

        AssertPlay("""{"notes":"Loose","noteGroups":{"debtors":"Ada"}}""", play);
    }

    [Fact]
    public async Task ANoteGroupThatAMigrationRenamesIsNotDoubled()
    {
        _scenario.Engine.ChangesPlay = play =>
        {
            var groups = play["noteGroups"]!.AsObject();
            groups.Remove("debtors", out var text);
            groups["owing"] = text;
        };

        var play = await MigratedPlayAsync("""{"noteGroups":{"debtors":"Ada","routes":"North"}}""");

        AssertPlay("""{"noteGroups":{"owing":"Ada","routes":"North"}}""", play);
    }

    [Fact]
    public async Task ANoteGroupThatAMigrationMergesIntoTheNotesIsNotDoubled()
    {
        _scenario.Engine.ChangesPlay = play =>
        {
            play["notes"] = $"{play["notes"]}\n\n{play["noteGroups"]!["debtors"]}";
            play.Remove("noteGroups");
        };

        var play = await MigratedPlayAsync("""{"notes":"Loose","noteGroups":{"debtors":"Ada"}}""");

        AssertPlay("""{"notes":"Loose\n\nAda"}""", play);
    }

    [Fact]
    public async Task ADroppedNoteGroupIsKeptAlthoughAnUntouchedOneHasTheSameWords()
    {
        _scenario.Engine.ChangesPlay = play => play["noteGroups"]!.AsObject().Remove("debtors");

        var play = await MigratedPlayAsync("""{"notes":"Ada owes","noteGroups":{"debtors":"Ada","routes":"Ada"}}""");

        AssertPlay("""{"notes":"Ada owes","noteGroups":{"debtors":"Ada","routes":"Ada"}}""", play);
    }

    [Fact]
    public async Task ADroppedNoteGroupIsKeptAlthoughARewrittenNoteAlreadyHadItsWords()
    {
        _scenario.Engine.ChangesPlay = play =>
        {
            play["notes"] = $"{play["notes"]}.";
            play.Remove("noteGroups");
        };

        var play = await MigratedPlayAsync("""{"notes":"Ada owes 2 coins","noteGroups":{"debtors":"Ada"}}""");

        AssertPlay("""{"notes":"Ada owes 2 coins.","noteGroups":{"debtors":"Ada"}}""", play);
    }

    [Fact]
    public async Task ANoteGroupThatAMigrationEmptiesKeepsItsText()
    {
        _scenario.Engine.ChangesPlay = play => play["noteGroups"]!["debtors"] = " ";

        var play = await MigratedPlayAsync("""{"noteGroups":{"debtors":"Ada"}}""");

        AssertPlay("""{"noteGroups":{"debtors":"Ada"}}""", play);
    }

    [Fact]
    public async Task AMigrationThatDropsTheOrderOfTheInventoryKeepsIt()
    {
        _scenario.Engine.ChangesPlay = play => play.Remove("inventoryOrder");

        var play = await MigratedPlayAsync("""{"inventoryOrder":["b","a"]}""");

        AssertPlay("""{"inventoryOrder":["b","a"]}""", play);
    }

    [Fact]
    public async Task AMigrationMayChangeTheOrderOfTheInventory()
    {
        _scenario.Engine.ChangesPlay = play => play["inventoryOrder"] = new JsonArray("c");

        var play = await MigratedPlayAsync("""{"inventoryOrder":["b","a"]}""");

        AssertPlay("""{"inventoryOrder":["c"]}""", play);
    }

    [Fact]
    public async Task AMigrationThatDropsTheRunningWorkKeepsIt()
    {
        const string play =
            """{"crafting":{"rope-1":{"entry":"dnd-2024:item:rope","cost":{"amount":3,"currency":"gp"},"days":5,"done":2}}}""";
        _scenario.Engine.ChangesPlay = migrated => migrated.Remove("crafting");

        AssertPlay(play, await MigratedPlayAsync(play));
    }

    [Fact]
    public async Task AMigrationThatDropsTheHoldingKeepsIt()
    {
        const string play =
            """{"holding":{"called":2,"facilities":{"forge-1":{"entry":"dnd-2024:item:rope","size":{"id":"small","name":{"en":"Small"}}}},"turns":{"1":{"days":7}}}}""";
        _scenario.Engine.ChangesPlay = migrated => migrated.Remove("holding");

        AssertPlay(play, await MigratedPlayAsync(play));
    }

    private async Task<string> MigratedPlayAsync(string play)
    {
        var character = _scenario.Finished();
        character.ChangePlay(play, WorldFactory.CreatedAt);

        var opened = await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.Current.Value, null), (opened.StateVersion, opened.MigrationHold));
        return character.Play!;
    }

    private static void AssertPlay(string expected, string actual) =>
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), JsonNode.Parse(actual)), actual);

    [Fact]
    public async Task AMigrationCalculatesWithTheFirstBookInTheOrderOfTheCampaign()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(
            Surveyor,
            CompendiumEntryFactory.Layer(),
            CompendiumEntryFactory.Layer("almanac", [new EntrySource("almanac", SourceKind.Book, 1)])));
        _scenario.Context.SourceAccess.Order = [CompendiumEntryFactory.Book, "almanac"];
        _scenario.Engine.AsksFor = Surveyor;
        var character = _scenario.Finished();

        await _scenario.OpenAsync(character);

        Assert.Equal(ContentPackFactory.Sample, character.Calculation!.UsedEntries![CompendiumEntryId.From(Surveyor)].PackId.Value);
    }

    [Fact]
    public async Task ALockedBookMakesTheCharacterWaitUntilItIsOpen()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor));
        _scenario.Engine.AsksFor = Surveyor;
        var character = _scenario.Finished();

        await _scenario.OpenAsync(character);

        Assert.Equal(MigrationHoldReason.WaitingForBook, character.MigrationHold!.Reason);
        Assert.Equal((MigrationScenario.Former, MigrationScenario.State), (character.StateVersion, character.State));
        Assert.Empty(_scenario.Runs);

        _scenario.Context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.Current, null), (character.StateVersion, character.MigrationHold));
    }

    [Fact]
    public async Task AChangeInTheMeantimeIsNotLost()
    {
        var character = _scenario.Finished();
        var winner = MigrationScenario.Copy(character);
        winner.ChangePlay("""{"notes":"Meanwhile"}""", WorldFactory.CreatedAt);
        _scenario.Context.Characters.CompetingSaves.Enqueue(winner);

        await _scenario.OpenAsync(character);

        var stored = Assert.Single(_scenario.Context.Characters.All);
        Assert.Equal((MigrationScenario.Current, """{"notes":"Meanwhile"}"""), (stored.StateVersion, stored.Play));
        Assert.Equal("""{"notes":"Meanwhile"}""", Assert.Single(_scenario.Items).Character!.Play);
    }

    [Fact]
    public async Task ABackupRecordedAfterTheRunHasFinishedStillExpires()
    {
        var character = _scenario.Finished();
        var faster = MigrationScenario.Copy(character);
        faster.Migrate(CharacterBackup.Of(faster) with { StateVersion = MigrationScenario.Current });
        var run = MigrationRun.ForSubject(
            MigrationTrigger.Opened,
            MigrationSubject.Of(character.Id),
            character.CampaignId,
            character.RuleSystemId,
            MigrationScenario.Current,
            Duration.FromMinutes(2),
            _scenario.Context.Clock.Now);
        run.Finish(new MigrationCounts(Migrated: 1), _scenario.Context.Clock.Now);
        await _scenario.Context.MigrationRunRepository.AddIfMissingAsync(run, Token);
        _scenario.Context.Characters.CompetingSaves.Enqueue(faster);

        await _scenario.OpenAsync(character);

        Assert.Equal(run.BackupsUntil, Assert.Single(_scenario.Items).ExpiresAt);
    }

    [Fact]
    public async Task AStatblockBackupRecordedAfterTheRunHasFinishedStillExpires()
    {
        var statblock = _scenario.Statblock();
        _scenario.Context.Statblocks.CompetingSaves.Enqueue(MigrationScenario.MigratedCopy(statblock));

        await _scenario.Context.StatblockMigrator(_scenario.Engine).LoadMigratedAsync(statblock, _scenario.Campaign, Token);

        Assert.All(_scenario.Items, item => Assert.NotNull(item.ExpiresAt));
        Assert.Single(_scenario.Items);
    }

    [Fact]
    public async Task ACharacterOpenedDuringAnInstallRunJoinsItsBackup()
    {
        var character = _scenario.Finished();
        var run = MigrationRun.ForInstall(character.RuleSystemId, MigrationScenario.Current, _scenario.Context.Clock.Now);
        await _scenario.Context.MigrationRunRepository.AddIfMissingAsync(run, Token);

        await _scenario.OpenAsync(character);

        Assert.Same(run, Assert.Single(_scenario.Runs));
        Assert.Equal(run.Id, Assert.Single(_scenario.Items).RunId);
    }
}
