using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Migrations.Commands.RevertMigrationRun;
using DmTool.Application.Migrations.Queries.GetMigrationRun;
using DmTool.Application.Migrations.Queries.ListMigrationRuns;
using DmTool.Application.RulePlugins.Commands.ConfirmRuleSystemUpgrade;
using DmTool.Domain;
using DmTool.Domain.Migrations;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NodaTime;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

public sealed class MigrationRunTests
{
    private readonly MigrationScenario _scenario = new();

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
    public async Task ANewMajorTouchesNothingUntilTheCampaignConfirms()
    {
        var inCampaign = _scenario.Finished();
        var alone = _scenario.Finished("Alone", inCampaign: false);
        await _scenario.InstallAsync("2.0.0");
        await _scenario.OpenAsync(inCampaign);
        Assert.All([inCampaign, alone], character => Assert.Equal(1, character.StateVersion.MajorLine));

        await new ConfirmRuleSystemUpgradeCommandHandler(
                _scenario.Context.Campaigns,
                _scenario.Context.RulePluginSelection,
                _scenario.Context.MigrationRuns,
                _scenario.Context.Policy,
                _scenario.Context.CampaignResponses,
                _scenario.Context.Clock)
            .Handle(new ConfirmRuleSystemUpgradeCommand(_scenario.Campaign.Id), Token);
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
            run.Target, MigrationHoldReason.TakenBack, _scenario.Context.Clock.Now, run.Id));

        await _scenario.RevertAsync(run);

        Assert.Equal((1, 0), (run.Counts!.Reverted, run.Counts.ChangedSince));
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

    [Fact]
    public async Task AFailedStatblockKeepsItsData()
    {
        _scenario.Engine.FailsOn = PluginOperation.MigrateStatblock;
        var statblock = _scenario.Statblock();

        var run = await _scenario.InstallAsync();

        Assert.Equal(("""{"ac":14}""", MigrationHoldReason.Failed, 1),
            (statblock.Data, statblock.MigrationHold!.Reason, run.Counts!.Failed));
    }

    private RevertMigrationRunCommandHandler RevertHandler() =>
        new(_scenario.Context.MigrationRunRepository, _scenario.Responses, _scenario.Context.CurrentUser,
            _scenario.Context.Policy, _scenario.Context.Clock);

    private ListMigrationRunsQueryHandler ListHandler() =>
        new(_scenario.Context.MigrationRunRepository, _scenario.Responses, _scenario.Context.Policy);
}
