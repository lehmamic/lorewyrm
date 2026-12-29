using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Migrations.Commands.RevertMigrationRun;
using DmTool.Application.Migrations.Queries.GetMigrationRun;
using DmTool.Application.Migrations.Queries.ListMigrationRuns;
using DmTool.Domain;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using NodaTime;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

public sealed class MigrationRunTests
{
    private readonly MigrationScenario _scenario = new();

    private static readonly CompendiumEntryId Tongue = CompendiumEntryId.From("dnd-2024:tongue:heron");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnInstallMigratesEveryCharacterAndStatblockOfTheMajorLine()
    {
        var inCampaign = _scenario.Finished();
        var alone = _scenario.Finished("Alone", inCampaign: false);
        var statblock = _scenario.Statblock();

        var run = await _scenario.InstallAsync();

        Assert.All([inCampaign.StateVersion, alone.StateVersion, statblock.StateVersion],
            version => Assert.Equal(MigrationScenario.Current, version));
        Assert.Equal((MigrationRunStatus.Completed, 3), (run.Status, run.Counts!.Migrated));
        Assert.Contains("\"from\":\"1.0.0\"", statblock.Data, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AStatblockMigrationReadsTheOpenLayers()
    {
        const string id = "dnd-2024:monster:free-toad";
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(
            id, CompendiumEntryFactory.SrdLayer(name: CompendiumEntryFactory.Text("Free Toad"))));
        _scenario.Engine.AsksFor = id;
        _scenario.Statblock();

        await _scenario.InstallAsync();

        Assert.Equal("Free Toad", _scenario.Engine.Found!.Value.GetProperty("name").GetProperty("en").GetString());
    }

    [Fact]
    public async Task ARunWithoutASignedInUserMigratesAStatblockThroughTheHook()
    {
        var statblock = _scenario.Statblock();
        _scenario.SignOut();

        var run = await _scenario.InstallAsync();

        Assert.Equal((MigrationScenario.Current, 1), (statblock.StateVersion, run.Counts!.Migrated));
        Assert.Contains("\"from\":\"1.0.0\"", statblock.Data, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ANewMajorTouchesNothingUntilTheCampaignConfirms()
    {
        var inCampaign = _scenario.Finished();
        var alone = _scenario.Finished("Alone", inCampaign: false);
        await _scenario.InstallAsync("2.0.0");
        await _scenario.OpenAsync(inCampaign);
        Assert.All([inCampaign, alone], character => Assert.Equal(1, character.StateVersion.MajorLine));

        await _scenario.ConfirmCampaignAsync();
        await _scenario.WorkAsync();

        Assert.Equal(("2.0.0", 1), (inCampaign.StateVersion.Value, alone.StateVersion.MajorLine));
        Assert.Contains(_scenario.Runs, run => run.Trigger == MigrationTrigger.CampaignUpgrade && run.Counts!.Migrated == 1);
    }

    [Fact]
    public async Task OneBrokenCharacterDoesNotStopTheOthers()
    {
        _scenario.Finished("Broken", state: "[]");
        var sound = _scenario.Finished();

        var run = await _scenario.InstallAsync();

        Assert.Equal(MigrationScenario.Current, sound.StateVersion);
        Assert.Equal(MigrationRunStatus.Completed, run.Status);
    }

    [Fact]
    public async Task AnInterruptedRunGoesOnWhenItsLeaseHasExpired()
    {
        var character = _scenario.Finished();
        var run = MigrationRun.ForInstall(RuleSystemCatalog.DnD2024, MigrationScenario.Current, _scenario.Context.Clock.Now);
        run.Begin();
        run.ExtendLease(_scenario.Context.Clock.Now + Duration.FromMinutes(2));
        await _scenario.Context.MigrationRunRepository.AddIfMissingAsync(run, Token);

        await _scenario.WorkAsync();
        Assert.Equal(MigrationScenario.Former, character.StateVersion);

        _scenario.Context.Clock.Advance(Duration.FromMinutes(3));
        await _scenario.WorkAsync();
        Assert.Equal((MigrationScenario.Current, MigrationRunStatus.Completed), (character.StateVersion, run.Status));
    }

    [Fact]
    public async Task ARunStopsWhenANewerVersionTookOver()
    {
        var character = _scenario.Finished();
        await _scenario.Context.MigrationRunRepository.AddIfMissingAsync(
            MigrationRun.ForInstall(RuleSystemCatalog.DnD2024, MigrationScenario.Current, _scenario.Context.Clock.Now), Token);
        _scenario.Context.Has(Plugin("1.2.0", pack: MigrationScenario.Pack));

        await _scenario.WorkAsync();

        Assert.Equal(MigrationScenario.Former, character.StateVersion);
        Assert.Equal(MigrationRunStatus.Completed, Assert.Single(_scenario.Runs).Status);
    }

    [Fact]
    public async Task TakingBackRestoresTheBackupAndLocksTheVersion()
    {
        var character = _scenario.Finished();
        var statblock = _scenario.Statblock();
        var run = await _scenario.InstallAsync();

        await _scenario.RevertAsync(run);
        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationRunStatus.Reverted, 2), (run.Status, run.Counts!.Reverted));
        Assert.Equal((MigrationScenario.State, MigrationScenario.Former, MigrationHoldReason.TakenBack),
            (character.State, character.StateVersion, character.MigrationHold!.Reason));
        Assert.Equal(("""{"ac":14}""", MigrationHoldReason.TakenBack), (statblock.Data, statblock.MigrationHold!.Reason));

        await _scenario.InstallAsync("1.1.1");
        Assert.Equal(("1.1.1", null), (character.StateVersion.Value, character.MigrationHold));
    }

    [Fact]
    public async Task MigratingAndTakingBackKeepTheAdditionsWhateverTheHookReturns()
    {
        var character = _scenario.Finished();
        character.AddAddition(Tongue, "speaker", null, true, WorldFactory.CreatedAt);
        _scenario.Engine.ReturnsAdditions = true;

        var run = await _scenario.InstallAsync();

        Assert.Equal(MigrationScenario.Current, character.StateVersion);
        Assert.Equal(Tongue, Assert.Single(character.Additions).EntryId);
        Assert.DoesNotContain("additions", character.State, StringComparison.Ordinal);
        Assert.All(
            _scenario.Engine.Inputs.Where(call => call.Operation == PluginOperation.Migrate),
            call => Assert.DoesNotContain("additions", call.Input.GetRawText(), StringComparison.Ordinal));
        Assert.Contains(
            _scenario.Engine.Inputs,
            call => call.Operation == PluginOperation.DeriveStats
                    && call.Input.GetRawText().Contains(Tongue.Value, StringComparison.Ordinal));

        await _scenario.RevertAsync(run);

        Assert.Equal((MigrationScenario.Former, 1), (character.StateVersion, character.Additions.Count));
    }

    [Fact]
    public async Task ACorrectionAfterAMigrationIsAChangeSinceAndSurvivesTheRevert()
    {
        var character = _scenario.Finished();
        var run = await _scenario.InstallAsync();
        character.AddAddition(Tongue, "speaker", null, true, WorldFactory.CreatedAt);

        await _scenario.RevertAsync(run);

        Assert.Equal((MigrationScenario.Current, 1), (character.StateVersion, character.Additions.Count));
    }

    [Fact]
    public async Task AnAdditionOfAClosedBookMakesTheMigrationWait()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Entry(Tongue.Value));
        var character = _scenario.Finished();
        character.AddAddition(Tongue, "speaker", null, true, WorldFactory.CreatedAt);

        await _scenario.InstallAsync();

        Assert.Equal(
            (MigrationScenario.Former, MigrationHoldReason.WaitingForBook),
            (character.StateVersion, character.MigrationHold!.Reason));
    }

    [Fact]
    public async Task ACharacterChangedSinceStaysAndIsNamed()
    {
        var changed = _scenario.Finished("Changed");
        var untouched = _scenario.Finished();
        var run = await _scenario.InstallAsync();
        changed.ChangePlay("""{"used":{"hitPoints":7}}""", WorldFactory.CreatedAt);

        await _scenario.RevertAsync(run);

        Assert.Equal((MigrationScenario.Current, MigrationScenario.Former), (changed.StateVersion, untouched.StateVersion));
        var detail = await new GetMigrationRunQueryHandler(
                _scenario.Context.MigrationRunRepository, _scenario.Responses, _scenario.Context.Policy)
            .Handle(new GetMigrationRunQuery(run.Id), Token);
        var item = Assert.Single(detail.Items);
        Assert.Equal(("Changed", MigrationOutcome.ChangedSince), (item.Name, item.Outcome));
    }

    [Fact]
    public async Task ARevertThatWasInterruptedAfterACharacterIsNotAChange()
    {
        var character = _scenario.Finished();
        var run = await _scenario.InstallAsync();
        var item = Assert.Single(_scenario.Items);
        character.TakeMigrationBack(item.Character!, new MigrationHold(
            run.RequireTarget(), MigrationHoldReason.TakenBack, _scenario.Context.Clock.Now, run.Id));

        await _scenario.RevertAsync(run);

        Assert.Equal((1, 0), (run.Counts!.Reverted, run.Counts.ChangedSince));
    }

    [Fact]
    public async Task TakingBackTwoRunsInARowDoesNotApplyTheNewerOneAgain()
    {
        var character = _scenario.Finished();
        var statblock = _scenario.Statblock();
        var first = await _scenario.InstallAsync();
        var second = await _scenario.InstallAsync("1.2.0");

        await _scenario.RevertAsync(second);
        await _scenario.RevertAsync(first);
        await _scenario.OpenAsync(character);
        await _scenario.Context.StatblockMigrator(_scenario.Engine).LoadMigratedAsync(statblock, _scenario.Campaign, Token);

        Assert.Equal((2, 0), (first.Counts!.Reverted, first.Counts.ChangedSince));
        Assert.Equal((MigrationScenario.Former, MigrationScenario.State, "1.2.0"),
            (character.StateVersion, character.State, character.MigrationHold!.Target.Value));
        Assert.Equal((MigrationScenario.Former, """{"ac":14}""", "1.2.0"),
            (statblock.StateVersion, statblock.Data, statblock.MigrationHold!.Target.Value));

        await _scenario.InstallAsync("1.3.0");
        Assert.Equal(("1.3.0", "1.3.0"), (character.StateVersion.Value, statblock.StateVersion.Value));
    }

    [Fact]
    public async Task ASecondRevertThatWasInterruptedIsNotAChange()
    {
        var character = _scenario.Finished();
        var statblock = _scenario.Statblock();
        var first = await _scenario.InstallAsync();
        await _scenario.RevertAsync(await _scenario.InstallAsync("1.2.0"));
        var hold = new MigrationHold(first.RequireTarget(), MigrationHoldReason.TakenBack, _scenario.Context.Clock.Now, first.Id);
        var backups = _scenario.Items.Where(item => item.RunId == first.Id).ToList();
        character.TakeMigrationBack(backups.Single(item => item.Character is not null).Character!, hold);
        statblock.TakeMigrationBack(backups.Single(item => item.Statblock is not null).Statblock!, hold);

        await _scenario.RevertAsync(first);

        Assert.Equal((2, 0), (first.Counts!.Reverted, first.Counts.ChangedSince));
    }

    [Fact]
    public async Task AFailedMajorIsForgottenOutsideTheCampaignAndRememberedInside()
    {
        var character = _scenario.Finished();
        await _scenario.InstallAsync();
        await _scenario.InstallAsync("2.0.0");
        _scenario.Engine.FailsOn = PluginOperation.Migrate;
        await _scenario.ConfirmCampaignAsync();
        await _scenario.WorkAsync();
        Assert.Equal("2.0.0", character.MigrationHold!.Target.Value);

        character.LeaveCampaign(WorldFactory.CreatedAt);
        await _scenario.OpenAsync(character);
        Assert.Null(character.MigrationHold);

        _scenario.Engine.FailsOn = null;
        _scenario.Engine.Calls.Clear();
        character.AssignTo(_scenario.Campaign.Id, character.RuleSystemId, 2, WorldFactory.CreatedAt);
        await _scenario.OpenAsync(character);
        Assert.Equal(("2.0.0", MigrationHoldReason.Failed), (character.MigrationHold!.Target.Value, character.MigrationHold.Reason));
        Assert.DoesNotContain(PluginOperation.Migrate, _scenario.Engine.Calls);
    }

    [Fact]
    public async Task ACharacterOfADeletedCampaignNoLongerWaitsForItsBook()
    {
        var character = _scenario.Finished(version: MigrationScenario.Current);
        character.HoldMigration(new MigrationHold(
            PluginVersion.From("2.0.0"), MigrationHoldReason.WaitingForBook, _scenario.Context.Clock.Now));
        _scenario.Campaign.Delete(WorldFactory.CreatedAt);

        await _scenario.OpenAsync(character);

        Assert.Null(character.MigrationHold);
    }

    [Fact]
    public async Task BackupsStayWhileARunIsTakenBackAndExpireAfterwards()
    {
        _scenario.Finished();
        var run = await _scenario.InstallAsync();
        var until = run.BackupsUntil;
        _scenario.SignInAsAdministrator();
        await RevertHandler().Handle(new RevertMigrationRunCommand(run.Id), Token);
        Assert.Null(Assert.Single(_scenario.Items).ExpiresAt);

        await _scenario.WorkAsync();

        Assert.Equal(until, Assert.Single(_scenario.Items).ExpiresAt);
    }

    [Fact]
    public async Task AfterThirtyDaysARunCannotBeTakenBack()
    {
        _scenario.Finished();
        var run = await _scenario.InstallAsync();
        _scenario.Context.Clock.Advance(Duration.FromDays(30));

        await Assert.ThrowsAsync<DomainException>(() => _scenario.RevertAsync(run));
    }

    [Fact]
    public async Task OnlyAnAdministratorSeesAndTakesBackRuns()
    {
        _scenario.Finished();
        var run = await _scenario.InstallAsync();

        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await RevertHandler().Handle(new RevertMigrationRunCommand(run.Id), Token));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await ListHandler().Handle(new ListMigrationRunsQuery(), Token));

        _scenario.SignInAsAdministrator();
        var listed = Assert.Single(await ListHandler().Handle(new ListMigrationRunsQuery(), Token));
        Assert.Equal(("1.1.0", true, 1), (listed.TargetVersion, listed.CanBeTakenBack, listed.Counts.Migrated));
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(2, 2)]
    [InlineData(1000, 3)]
    public async Task ListsAsManyRunsAsAsked(int limit, int expected)
    {
        for (var index = 0; index < 3; index++)
        {
            _scenario.Finished();
            await _scenario.InstallAsync($"1.{index + 1}.0");
        }

        _scenario.SignInAsAdministrator();

        Assert.Equal(expected, (await ListHandler().Handle(new ListMigrationRunsQuery(limit), Token)).Count);
    }

    [Fact]
    public async Task AFailedStatblockKeepsItsData()
    {
        _scenario.Engine.FailsOn = PluginOperation.MigrateStatblock;
        var statblock = _scenario.Statblock();

        var run = await _scenario.InstallAsync();

        Assert.Equal(("""{"ac":14}""", MigrationHoldReason.Failed, 1),
            (statblock.Data, statblock.MigrationHold!.Reason, run.Counts!.Failed));
    }

    [Fact]
    public async Task ASlowerFailureKeepsTheBackupOfAConcurrentMigration()
    {
        var character = _scenario.Finished();
        var statblock = _scenario.Statblock();
        var run = await AddInstallRunAsync();
        await MigrateMeanwhileAsync(run, character);
        await MigrateMeanwhileAsync(run, statblock);
        _scenario.Engine.FailsAlways = true;

        await _scenario.WorkAsync();

        Assert.Equal((2, 0), (run.Counts!.Migrated, run.Counts.Failed));
        await AssertCanBeTakenBackAsync(run);
        Assert.Equal((MigrationScenario.Former, MigrationScenario.Former),
            (Assert.Single(_scenario.Context.Characters.All).StateVersion,
                Assert.Single(_scenario.Context.Statblocks.All).StateVersion));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ASlowerAttemptWaitingForABookKeepsTheBackupOfAConcurrentMigration(bool hasWaitedBefore)
    {
        const string surveyor = "dnd-2024:background:surveyor";
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Entry(surveyor));
        _scenario.Engine.AsksFor = surveyor;
        var character = _scenario.Finished();
        if (hasWaitedBefore)
        {
            await _scenario.OpenAsync(character);
        }

        var run = await AddInstallRunAsync();
        await MigrateMeanwhileAsync(run, character);

        await _scenario.WorkAsync();

        Assert.Equal((1, 0), (run.Counts!.Migrated, run.Counts.Waiting));
        await AssertCanBeTakenBackAsync(run);
        Assert.Equal(MigrationScenario.Former, Assert.Single(_scenario.Context.Characters.All).StateVersion);
    }

    [Fact]
    public async Task BackupsNoLongerExpireBeforeARunIsMarkedAsReverting()
    {
        _scenario.Finished();
        var run = await _scenario.InstallAsync();
        _scenario.SignInAsAdministrator();
        var expiries = new List<Instant?>();
        _scenario.Context.MigrationRunRepository.BeforeUpdate = _ =>
            expiries.Add(Assert.Single(_scenario.Items).ExpiresAt);

        await RevertHandler().Handle(new RevertMigrationRunCommand(run.Id), Token);

        Assert.Null(Assert.Single(expiries));
    }

    [Fact]
    public async Task BackupsExpireAgainWhenTakingBackCouldNotBeSaved()
    {
        _scenario.Finished();
        var run = await _scenario.InstallAsync();
        _scenario.SignInAsAdministrator();
        _scenario.Context.MigrationRunRepository.BeforeUpdate = _ => throw new ConcurrentChangeException();

        await Assert.ThrowsAsync<ConcurrentChangeException>(async () =>
            await RevertHandler().Handle(new RevertMigrationRunCommand(run.Id), Token));

        Assert.NotNull(run.BackupsUntil);
        Assert.Equal(run.BackupsUntil, Assert.Single(_scenario.Items).ExpiresAt);
    }

    private async Task<MigrationRun> AddInstallRunAsync()
    {
        var run = MigrationRun.ForInstall(
            RuleSystemCatalog.DnD2024, MigrationScenario.Current, _scenario.Context.Clock.Now);
        await _scenario.Context.MigrationRunRepository.AddIfMissingAsync(run, Token);
        return run;
    }

    private async Task MigrateMeanwhileAsync(MigrationRun run, Character character)
    {
        var faster = MigrationScenario.Copy(character);
        var backup = CharacterBackup.Of(faster);
        faster.Migrate(backup with { StateVersion = MigrationScenario.Current });
        await _scenario.Context.MigrationRunRepository.SaveItemAsync(
            MigrationItem.Migrated(run.Id, backup, faster), Token);
        _scenario.Context.Characters.CompetingSaves.Enqueue(faster);
    }

    private async Task MigrateMeanwhileAsync(MigrationRun run, Statblock statblock)
    {
        var faster = MigrationScenario.MigratedCopy(statblock);
        await _scenario.Context.MigrationRunRepository.SaveItemAsync(
            MigrationItem.Migrated(run.Id, StatblockBackup.Of(statblock), faster), Token);
        _scenario.Context.Statblocks.CompetingSaves.Enqueue(faster);
    }

    private async Task AssertCanBeTakenBackAsync(MigrationRun run)
    {
        var migrated = run.Counts!.Migrated;
        Assert.All(_scenario.Items, item => Assert.True(item.Character is not null || item.Statblock is not null));
        await _scenario.RevertAsync(run);
        Assert.Equal((migrated, 0), (run.Counts!.Reverted, run.Counts.ChangedSince));
    }

    private RevertMigrationRunCommandHandler RevertHandler() =>
        new(_scenario.Context.MigrationRunRepository, _scenario.Responses, _scenario.Context.CurrentUser,
            _scenario.Context.Policy, _scenario.Context.Clock);

    private ListMigrationRunsQueryHandler ListHandler() =>
        new(_scenario.Context.MigrationRunRepository, _scenario.Responses, _scenario.Context.Policy);
}
