using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallBundledRulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;
using Microsoft.Extensions.Logging;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class InstallBundledRulePluginsTests
{
    private readonly HandlerContext _context = new();
    private readonly RecordingLogger<InstallBundledRulePluginsCommandHandler> _log = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task InstallsEveryValidBundleWithoutASignedInUser()
    {
        _context.CurrentUser.IsAuthenticated.Returns(false);

        var response = await StartAsync(
            new RulePluginBundle("broken", "not json", Script, Pack), new RulePluginBundle("dnd-2024", Manifest(), Script, Pack));

        Assert.Equal(2, response.Bundles);
        Assert.Equal(["dnd-2024@1.0.0"], await InstalledAsync());
    }

    [Fact]
    public async Task DoesNotBringBackABundledVersionThatWasReplaced()
    {
        _context.PublishedStudios.Has("0.10.0", "1.0");
        await StartAsync(Bundle());
        await _context.RulePluginInstaller.InstallAsync(Install("1.1.0"), Token);
        await _context.FinishMigrationsAsync();
        var saved = _context.ContentPacks.SavedCount;

        await StartAsync(Bundle(change: pack => pack["manifest"]!["version"] = "1.0.1"));

        Assert.Equal(["dnd-2024@1.1.0"], await InstalledAsync());
        Assert.Equal(saved, _context.ContentPacks.SavedCount);
    }

    [Fact]
    public async Task ImportsTheCompendiumPacksAsLayersOfThePluginAndASecondStartChangesNothing()
    {
        await StartAsync(Bundle());

        Assert.Equal(PackOrigin.Plugin, Assert.Single(await _context.ContentPacks.ListAsync(Token)).Origin);
        Assert.Equal(5, _context.Compendium.All.Count);
        var saved = (_context.ContentPacks.SavedCount, _context.Compendium.SavedCount, _context.RulePlugins.AddCount);

        await StartAsync(Bundle());

        Assert.Equal(saved, (_context.ContentPacks.SavedCount, _context.Compendium.SavedCount, _context.RulePlugins.AddCount));
    }

    [Fact]
    public async Task ImportsThePacksOfAPluginThatIsAlreadyInstalled()
    {
        await _context.RulePluginInstaller.InstallAsync(Install(), Token);

        await StartAsync(Bundle());

        Assert.Single(await _context.ContentPacks.ListAsync(Token));
        Assert.Equal(1, _context.RulePlugins.AddCount);
    }

    [Theory]
    [InlineData("1.0.0", "2.0.0", false, false)]
    [InlineData("1.0.0", "1.1.0-beta.1", false, true)]
    [InlineData("1.0.0-beta.1", null, false, false)]
    [InlineData("1.0.0-beta.1", null, true, true)]
    public async Task OnlyTheHighestAcceptedVersionBringsItsPacks(
        string version, string? installed, bool preferPrereleases, bool isImported)
    {
        _context.Updates = new PluginUpdatePolicy(preferPrereleases);
        if (installed is not null)
        {
            await _context.RulePluginInstaller.InstallAsync(Install(installed), Token);
        }

        await StartAsync(Bundle(version));

        Assert.Equal(isImported ? 1 : 0, _context.ContentPacks.SavedCount);
        Assert.Contains($"dnd-2024@{version}", await InstalledAsync());
    }

    [Theory]
    [InlineData("kind")]
    [InlineData("system")]
    public async Task APackWithABookOrOfAnotherSystemWritesNothingAndTheNextBundleIsInstalled(string wrong)
    {
        var bundle = Bundle(change: pack =>
        {
            if (wrong == "kind")
            {
                pack["manifest"]!["sources"]![0]!["kind"] = "book";
            }
        });
        var broken = wrong == "system" ? bundle with { Manifest = Manifest(id: "chess") } : bundle;

        await StartAsync(broken, new RulePluginBundle("go", Manifest(id: "go"), Script, RulePluginBundle.EmptyPack));

        Assert.Equal(["go@1.0.0"], await InstalledAsync());
        Assert.Equal((0, 0), (_context.ContentPacks.SavedCount, _context.Compendium.SavedCount));
    }

    [Fact]
    public async Task OtherContentUnderTheSamePackVersionIsNotOverwritten()
    {
        await StartAsync(Bundle());
        var saved = _context.ContentPacks.SavedCount;

        await StartAsync(Bundle("1.1.0", pack => pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss"));

        Assert.Equal(["dnd-2024@1.0.0"], await InstalledAsync());
        Assert.Equal(saved, _context.ContentPacks.SavedCount);
    }

    [Theory]
    [InlineData("1.1.0", "1.0.0", false, "1.1.0")]
    [InlineData("1.0.0", "1.1.0", false, "1.1.0")]
    [InlineData("1.1.0-beta.1", "1.0.0", false, "1.0.0")]
    [InlineData("1.1.0-beta.1", "1.0.0", true, "1.1.0-beta.1")]
    public async Task AStartKeepsAHigherPackThatWasUploaded(
        string uploaded, string bundled, bool preferPrereleases, string expected)
    {
        await StartAsync(BundleWithPack(uploaded));
        _context.Updates = new PluginUpdatePolicy(preferPrereleases);

        await StartAsync(BundleWithPack(bundled, plugin: "1.0.1"));

        var pack = Assert.Single(await _context.ContentPacks.ListAsync(Token));
        Assert.Equal((expected, true), (pack.Version, pack.ComesWithPlugin));
        Assert.Contains("dnd-2024@1.0.1", await InstalledAsync());
        Assert.Equal(expected == uploaded, _log.Entries.Any(entry => entry.Message.Contains($"{uploaded} is installed and higher")));
    }

    [Fact]
    public async Task ABundleThatNoLongerBringsAPackReleasesItAndASecondStartSavesNothing()
    {
        await StartAsync(Bundle());
        var next = Bundle("1.1.0") with { Compendium = [] };

        await StartAsync(next);

        Assert.False(Assert.Single(await _context.ContentPacks.ListAsync(Token)).ComesWithPlugin);
        var saved = _context.ContentPacks.SavedCount;

        await StartAsync(next);

        Assert.Equal(saved, _context.ContentPacks.SavedCount);
    }

    [Fact]
    public async Task AStartLeavesARetiredPackAloneAndLogsAWarning()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        await _context.RulePluginInstaller.InstallAsync(Install(), Token);
        await _context.ContentPackRetirements.RetireAsync(SampleContentPack.Dnd, "en", Token);
        var saved = (_context.ContentPacks.SavedCount, _context.Compendium.SavedCount);

        await StartAsync(Bundle());

        Assert.Equal(saved, (_context.ContentPacks.SavedCount, _context.Compendium.SavedCount));
        Assert.All(_context.Compendium.All, entry => Assert.True(entry.IsRemoved));
        Assert.Contains(_log.Entries, entry => entry.Level == LogLevel.Warning && entry.Message.Contains("is retired", StringComparison.Ordinal));
    }

    [Fact]
    public async Task APluginWithoutCompendiumPacksIsRefusedWhenItsReplacementsAre()
    {
        await StartAsync(BundleReplacing("dnd-2024:spell:shocking-grasp"));

        Assert.Empty(await InstalledAsync());
        var failure = Assert.IsType<PackageRejectedException>(Assert.Single(_log.Exceptions));
        Assert.Contains("dnd-2024:spell:shocking-grasp", Assert.Single(failure.Problems), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("1.1.0", false)]
    public async Task APluginWithoutCompendiumPacksLogsTheWarningsOfItsReplacements(string? installed, bool isChecked)
    {
        _context.Compendium.Seed(new CompendiumEntry(CompendiumEntryId.From("dnd-2024:class:knight"), [Layer()]));
        if (installed is not null)
        {
            await _context.RulePluginInstaller.InstallAsync(Install(installed), Token);
        }

        await StartAsync(BundleReplacing("dnd-2024:class:knight"));

        Assert.Contains("dnd-2024@1.0.0", await InstalledAsync());
        Assert.Equal(
            isChecked,
            _log.Entries.Any(entry => entry.Level == LogLevel.Warning
                                      && entry.Message.Contains("dnd-2024:class:knight", StringComparison.Ordinal)));
        Assert.DoesNotContain(_log.Entries, entry => entry.Message.Contains("not imported", StringComparison.Ordinal));
    }

    private static RulePluginBundle BundleReplacing(string former) =>
        new(
            "dnd-2024",
            Manifest(),
            Script,
            $$$"""{"entries":[{"id":"dnd-2024:class:fighter","type":"class","name":{"en":"Fighter"},"replaces":["{{{former}}}"]}]}""");

    private static RulePluginBundle BundleWithPack(string version, string plugin = "1.0.0") =>
        Bundle(plugin, pack => pack["manifest"]!["version"] = version);

    private static RulePluginBundle Bundle(string version = "1.0.0", Action<JsonNode>? change = null)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        foreach (var source in pack["manifest"]!["sources"]!.AsArray())
        {
            source!["kind"] = "srd";
        }

        change?.Invoke(pack);
        return new RulePluginBundle("dnd-2024", Manifest(version), Script, Pack)
        {
            Compendium = [new ContentPackBundle(SampleContentPack.Dnd, pack.ToJsonString(), sample.Images)],
        };
    }

    private async Task<IEnumerable<string>> InstalledAsync() =>
        (await _context.RulePlugins.ListAsync(Token)).Select(plugin => plugin.Id.Value);

    private async Task<InstallBundledRulePluginsResponse> StartAsync(params RulePluginBundle[] available)
    {
        var bundles = Substitute.For<IRulePluginBundleSource>();
        bundles.ListAsync(Token).Returns(available);

        return await new InstallBundledRulePluginsCommandHandler(
                bundles, _context.RulePluginInstaller, _context.PluginCompendium, _context.RulePlugins, _context.Updates,
                _context.WriteLock, _log)
            .Handle(new InstallBundledRulePluginsCommand(), Token);
    }
}
