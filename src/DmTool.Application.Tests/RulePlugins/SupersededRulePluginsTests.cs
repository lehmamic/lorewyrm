using DmTool.Application.Cleanup;
using DmTool.Application.Cleanup.Queries.ListRulePluginVersions;
using DmTool.Application.Migrations;
using DmTool.Application.Tests.Cleanup;
using DmTool.Application.Tests.Migrations;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class SupersededRulePluginsTests
{
    private readonly CleanupScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MigrationScenario Migrations => _scenario.Migrations;

    private HandlerContext Context => _scenario.Context;

    [Theory]
    [InlineData("the newest Studio runs the newest version", "1.2", "1.3.0")]
    [InlineData("it runs an older one", "1.1", "1.2.0 1.3.0")]
    [InlineData("it runs none", "1.9", "1.3.0")]
    public async Task KeepsTheNewestAndTheHighestForThePublishedStudio(string name, string api, string expected)
    {
        Context.Has(Plugin("1.2.0", api: "1.1"));
        Context.Has(Plugin("1.3.0", api: "1.2"));
        Context.PublishedStudios.Has("0.10.0", api == "1.9" ? "2.0" : api);

        await MigrateAsync("1.3.0");

        Assert.True(expected == await InstalledAsync(), $"{name}: {await InstalledAsync()}");
    }

    [Fact]
    public async Task TheStockOfTodayIsCleanedUpOnceWithStudio0100()
    {
        await Context.PublishedStudios.SaveAsync(PublishedStudio.WithoutFile("0.10.0"), Token);
        foreach (var (version, api) in new[] { ("0.1.0", "1.0"), ("1.20.0", "1.37"), ("1.28.0", "1.45"), ("1.29.0", "1.48") })
        {
            Context.Has(Plugin(version, api: api));
        }

        await RemoveAsync();
        Assert.Equal("1.0.0 1.1.0 0.1.0 1.20.0 1.28.0 1.29.0", await InstalledAsync());

        await Migrations.WorkAsync();
        await RemoveAsync();

        Assert.Equal("1.29.0", await InstalledAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RemovesNothingWhenTheApiOfTheNewestStudioIsUnknown(bool isStudioKnown)
    {
        if (isStudioKnown)
        {
            Context.PublishedStudios.Has("0.12.0");
        }

        await MigrateAsync("1.1.0");

        Assert.Equal("1.0.0 1.1.0", await InstalledAsync());
        Assert.Equal(SupersededPluginState.StudioUnknown, (await FindAsync("1.0.0")).Superseded);
    }

    [Fact]
    public async Task ANewStudioLetsGoOfTheVersionThatWasKeptForTheOldOne()
    {
        Context.Has(Plugin("1.2.0", api: "1.2"));
        Context.PublishedStudios.Has("0.10.0", "1.0");
        await MigrateAsync("1.2.0");
        Assert.Equal("1.1.0 1.2.0", await InstalledAsync());

        Context.PublishedStudios.Has("0.11.0", "1.2");
        await RemoveAsync();

        Assert.Equal("1.2.0", await InstalledAsync());
    }

    [Fact]
    public async Task FailuresDoNotKeepTheOldVersionsAndAreListed()
    {
        var character = Migrations.Finished();
        var statblock = Migrations.Statblock();
        Migrations.Engine.FailsAlways = true;
        Context.PublishedStudios.Has("0.10.0", "1.0");

        await MigrateAsync("1.1.0");

        Assert.Equal("1.1.0", await InstalledAsync());
        Assert.Equal(
            [(character.Id.Value, MigrationOutcome.Failed), (statblock.Id.Value, MigrationOutcome.Failed)],
            Migrations.Items.OrderBy(item => item.Subject.Kind).Select(item => (item.Subject.Id, item.Outcome)));
        Assert.Equal(MigrationScenario.State, (await Migrations.OpenAsync(character)).State);
        Assert.Equal(MigrationScenario.Former, character.StateVersion);
    }

    [Fact]
    public async Task AnUnexpectedErrorIsListedAsAFailureToo()
    {
        var character = Migrations.Finished();
        Migrations.Engine.BeforeMigrate = () => throw new InvalidOperationException("Broken.");
        Context.PublishedStudios.Has("0.10.0", "1.0");

        await MigrateAsync("1.1.0");

        var item = Assert.Single(Migrations.Items);
        Assert.Equal(
            (character.Id.Value, MigrationOutcome.Failed, "Mira", MigrationRunExecutor.NotMigrated),
            (item.Subject.Id, item.Outcome, item.Name, item.Message));
        Assert.Equal("1.1.0", await InstalledAsync());
    }

    [Fact]
    public async Task ADocumentThatCannotBeReadStopsNeitherTheOthersNorTheRemoval()
    {
        var broken = Migrations.Finished("Bramble");
        var sound = Migrations.Finished();
        Context.Characters.BrokenDocument = broken.Id;
        Context.PublishedStudios.Has("0.10.0", "1.0");

        await MigrateAsync("1.1.0");

        var item = Migrations.Items.Single(item => item.Subject.Id == broken.Id.Value);
        Assert.Equal((MigrationOutcome.Failed, null, MigrationRunExecutor.NotMigrated), (item.Outcome, item.Name, item.Message));
        Assert.Equal(MigrationScenario.Current, sound.StateVersion);
        Assert.Equal("1.1.0", await InstalledAsync());
    }

    [Fact]
    public async Task AFailedDeletionIsLoggedAndDoesNotStopTheOthers()
    {
        Context.Has(Plugin("1.2.0"));
        Context.PublishedStudios.Has("0.10.0", "1.0");
        Context.RulePlugins.FailsToRemove = RulePluginId.From("dnd-2024@1.0.0");

        await MigrateAsync("1.2.0");

        Assert.Equal("1.0.0 1.2.0", await InstalledAsync());
        Assert.Equal([LogLevel.Error, LogLevel.Information], Context.RemovalLog.Entries.Select(entry => entry.Level));
        Assert.Contains("dnd-2024@1.0.0", Context.RemovalLog.Entries[0].Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task OtherMajorLinesAndPrereleasesStay()
    {
        Context.Has(Plugin("1.2.0-beta.1"));
        Context.Has(Plugin("2.0.0"));
        Context.PublishedStudios.Has("0.10.0", "1.0");

        await MigrateAsync("1.1.0");

        Assert.Equal("1.1.0 1.2.0-beta.1 2.0.0", await InstalledAsync());
    }

    [Fact]
    public async Task APreferredPrereleaseHasToFinishTheMigration()
    {
        Context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        Context.Has(Plugin("1.2.0-beta.1"));
        Context.PublishedStudios.Has("0.10.0", "1.0");

        await RemoveAsync();
        Assert.Equal("1.0.0 1.1.0 1.2.0-beta.1", await InstalledAsync());

        await Migrations.WorkAsync();
        await RemoveAsync();
        Assert.Equal("1.1.0 1.2.0-beta.1", await InstalledAsync());
    }

    [Fact]
    public async Task TheListSaysWhyASecondVersionIsStillThereAndCountsItAsUnused()
    {
        Context.Has(Plugin("1.2.0", api: "1.2"));
        Context.PublishedStudios.Has("0.10.0", "1.0");

        var (waiting, kept, newest) = (await FindAsync("1.0.0"), await FindAsync("1.1.0"), await FindAsync("1.2.0"));

        Assert.Equal((SupersededPluginState.WaitsForMigration, null), (waiting.Superseded, waiting.KeptForStudio));
        Assert.Equal((SupersededPluginState.KeptForStudio, "0.10.0"), (kept.Superseded, kept.KeptForStudio));
        Assert.Null(newest.Superseded);
        Assert.Equal(
            [(PluginVersionUse.None, 0), (PluginVersionUse.None, 0), (PluginVersionUse.Campaigns, 1)],
            new[] { waiting, kept, newest }.Select(version => (version.Use, version.Campaigns)));
    }

    private async Task MigrateAsync(string version)
    {
        await Migrations.InstallAsync(version);
        await RemoveAsync();
    }

    private Task RemoveAsync() => Context.SupersededRulePlugins.RemoveAsync(Token);

    private async Task<RulePluginVersionResponse> FindAsync(string version) =>
        (await _scenario.ListPluginsAsync()).Single(listed => listed.Version == version);

    private async Task<string> InstalledAsync() =>
        string.Join(' ', (await Context.RulePlugins.ListAsync(Token)).Select(plugin => plugin.Manifest.Version.Value));
}
