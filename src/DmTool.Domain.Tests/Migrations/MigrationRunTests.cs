using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Migrations;

public sealed class MigrationRunTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 18, 0);

    [Fact]
    public void TheBackupsStayForThirtyDaysAfterTheRun()
    {
        var run = Finished();

        Assert.Equal(Now + Duration.FromDays(30), run.BackupsUntil);
        Assert.True(run.CanBeTakenBack(Now + Duration.FromDays(29)));
        Assert.False(run.CanBeTakenBack(Now + Duration.FromDays(30)));
        Assert.Throws<DomainException>(() => run.TakeBack(UserId.New(), Now + Duration.FromDays(30)));
    }

    [Fact]
    public void ARunIsTakenBackOnce()
    {
        var run = Finished();
        run.TakeBack(UserId.New(), Now);

        Assert.Throws<DomainException>(() => run.TakeBack(UserId.New(), Now));
        run.FinishTakingBack(new MigrationCounts(Reverted: 1), Now);

        Assert.Equal((MigrationRunStatus.Reverted, Now), (run.Status, run.RevertedAt));
        Assert.Throws<DomainException>(() => run.TakeBack(UserId.New(), Now));
    }

    [Fact]
    public void ARunningRunCannotBeTakenBack() =>
        Assert.Throws<DomainException>(() => Started().TakeBack(UserId.New(), Now));

    [Fact]
    public void ARunWithoutMigratedContentCannotBeTakenBack()
    {
        var run = Started();
        run.Finish(new MigrationCounts(Failed: 2), Now);

        Assert.Throws<DomainException>(() => run.TakeBack(UserId.New(), Now));
    }

    [Fact]
    public void AChosenReplacementCanRunAgainAndIsKnownByItsKey()
    {
        EntryReplacement[] pairs =
            [new(CompendiumEntryId.From("dnd-2024:item:lamp"), CompendiumEntryId.From("dnd-2024:item:lantern"))];
        var cause = new ReplacementCause("Lamp", "Lantern");

        var first = MigrationRun.ForChosenReplacement(RuleSystemCatalog.DnD2024, pairs, cause, Now);
        var second = MigrationRun.ForChosenReplacement(RuleSystemCatalog.DnD2024, pairs, cause, Now);
        var ofPack = MigrationRun.ForReplacements(RuleSystemCatalog.DnD2024, pairs, cause, Now);

        Assert.NotEqual(first.Key, second.Key);
        Assert.True(first.IsChosenReplacement);
        Assert.False(ofPack.IsChosenReplacement);
        Assert.Equal(
            (MigrationTrigger.ChosenReplacement, MigrationTrigger.ReplacedEntries),
            (MigrationRun.TriggerOfReplacement(first.Key), MigrationRun.TriggerOfReplacement(ofPack.Key)));
    }

    private static MigrationRun Started() =>
        MigrationRun.ForInstall(RuleSystemCatalog.DnD2024, PluginVersion.From("1.1.0"), Now);

    private static MigrationRun Finished()
    {
        var run = Started();
        run.Begin();
        run.Finish(new MigrationCounts(Migrated: 1), Now);
        return run;
    }
}
