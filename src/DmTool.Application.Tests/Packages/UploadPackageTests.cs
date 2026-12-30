using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Packages;
using DmTool.Application.Packages.Commands.UploadPackage;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.RulePlugins;
using DmTool.Application.Migrations;
using DmTool.Application.Tests.Migrations;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using Mediator;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Packages;

public sealed class UploadPackageTests
{
    private const string Golden = """[{"name":"level 1","operation":"deriveStats","seed":0,"input":{},"expected":{"values":{}}}]""";

    private readonly HandlerContext _context = new();
    private readonly IPackageArchiveReader _archives = Substitute.For<IPackageArchiveReader>();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly ISender _sender = Substitute.For<ISender>();

    public UploadPackageTests()
    {
        _context.CurrentUser.IsPackagePublisher.Returns(true);
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs(ParseJson("""{"values":{}}"""));
        _sender.Send(Arg.Any<InstallRulePluginCommand>(), Arg.Any<CancellationToken>()).Returns(call =>
            new InstallRulePluginCommandHandler(_context.Policy, _context.RulePluginInstaller)
                .Handle(call.Arg<InstallRulePluginCommand>(), Token));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public async Task ImportsAContentPackForAnAdministratorOrAPackagePublisher(bool isAdministrator, bool isPackagePublisher)
    {
        _context.CurrentUser.IsAdministrator.Returns(isAdministrator);
        _context.CurrentUser.IsPackagePublisher.Returns(isPackagePublisher);

        var response = await Upload(ContentPack(Sample()));

        Assert.Equal(
            (PackageKind.ContentPack, "dnd-2024-sample", "1.0.0", ImportStatus.Imported),
            (response.Kind, response.Id, response.Version, response.Status));
        Assert.Empty(response.Warnings);
        Assert.Equal((0, 5), (response.Details.GoldenCases, Assert.Single(response.Details.ContentPacks).Added));
        Assert.Equal(5, _context.Compendium.All.Count);
    }

    [Fact]
    public async Task NeitherReadsNorWritesForAnyoneElse()
    {
        _context.CurrentUser.IsPackagePublisher.Returns(false);

        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Upload(ContentPack(Sample())));

        Assert.Empty(_archives.ReceivedCalls());
        AssertNothingWritten();
    }

    [Theory]
    [InlineData("1.0.0", false, false)]
    [InlineData("1.0.0", true, false)]
    [InlineData("2.0.0", false, false)]
    [InlineData("2.0.0", true, false)]
    [InlineData("2.0.0", false, true)]
    public async Task AnUploadDoesNotReviveARetiredPack(string version, bool dryRun, bool contentPacksOnly)
    {
        await RetireAfterUploadAsync();
        var saved = (_context.Compendium.SavedCount, _context.BookContent.SavedCount, _context.ContentPacks.SavedCount);

        var response = await Upload(ContentPack(Versioned(Sample(), version)), dryRun, contentPacksOnly);

        Assert.Equal(ImportStatus.Unchanged, response.Status);
        Assert.Contains("is retired", Assert.Single(response.Warnings), StringComparison.Ordinal);
        Assert.Equal(response.Warnings, Assert.Single(response.Details.ContentPacks).Warnings);
        Assert.Equal(saved, (_context.Compendium.SavedCount, _context.BookContent.SavedCount, _context.ContentPacks.SavedCount));
    }

    [Fact]
    public async Task APluginLeavesARetiredPackOfItsCompendiumAlone()
    {
        await RetireAfterUploadAsync();
        var saved = _context.ContentPacks.SavedCount;

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        Assert.Contains(response.Warnings, warning => warning.Contains("is retired", StringComparison.Ordinal));
        Assert.Equal(saved, _context.ContentPacks.SavedCount);
        Assert.All(_context.Compendium.All, entry => Assert.True(entry.IsRemoved));
    }

    [Fact]
    public async Task InstallsAPluginAfterItsCompendiumPacks()
    {
        var packsBeforeInstall = 0;
        _sender.When(sender => sender.Send(Arg.Any<InstallRulePluginCommand>(), Arg.Any<CancellationToken>()))
            .Do(_ => packsBeforeInstall = _context.ContentPacks.SavedCount);

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        Assert.Equal(
            (PackageKind.Plugin, "dnd-2024", "1.0.0", ImportStatus.Imported),
            (response.Kind, response.Id, response.Version, response.Status));
        Assert.Empty(response.Warnings);
        Assert.Equal((1, "dnd-2024-sample"), (response.Details.GoldenCases, Assert.Single(response.Details.ContentPacks).PackId));
        Assert.Equal((1, 1), (packsBeforeInstall, _context.RulePlugins.AddCount));
    }

    [Theory]
    [InlineData("1.0.0", false)]
    [InlineData("1.0.0-dev.1", true)]
    public async Task InstallsASystemOutsideTheCatalogTogetherWithItsCompendiumPacks(string version, bool preferPrereleases)
    {
        _context.Updates = new PluginUpdatePolicy(preferPrereleases);
        var plugin = Plugin() with
        {
            Manifest = Manifest(version, id: "chess"),
            Pack = Pack.Replace("dnd-2024", "chess", StringComparison.Ordinal),
            Compendium =
            [
                new ContentPackBundle(
                    "chess-sample",
                    OpenSample().ToJsonString().Replace("dnd-2024", "chess", StringComparison.Ordinal),
                    Images(SampleContentPack.Dnd)),
            ],
        };

        var response = await Upload(plugin);

        Assert.Equal(("chess", ImportStatus.Imported), (response.Id, response.Status));
        Assert.Equal("chess-sample", Assert.Single(response.Details.ContentPacks).PackId);
        Assert.Equal((1, 1), (_context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("[]")]
    public async Task WarnsWhenThePluginHasNoGoldenCases(string? golden)
    {
        var response = await Upload(Plugin() with { GoldenCases = golden });

        Assert.Contains("golden.json", Assert.Single(response.Warnings), StringComparison.Ordinal);
        Assert.Equal(1, _context.RulePlugins.AddCount);
    }

    [Fact]
    public async Task APluginWithoutPackHasTheSameContentAsItsBundleAtStart()
    {
        await Upload(Plugin() with { Pack = null });

        var installed = Assert.Single(await _context.RulePlugins.ListAsync(Token));
        Assert.Equal(RulePluginBundle.EmptyPack, installed.Pack);
    }

    [Fact]
    public async Task TheSamePluginAgainIsUnchangedAndANewPackVersionAnUpdate()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        Assert.Equal(ImportStatus.Unchanged, (await Upload(Plugin(compendium: [Compendium(OpenSample())]))).Status);

        var pack = OpenSample();
        pack["manifest"]!["version"] = "1.1.0";
        Assert.Equal(ImportStatus.Updated, (await Upload(Plugin(compendium: [Compendium(pack)]))).Status);
        Assert.Equal(1, _context.RulePlugins.AddCount);
    }

    public static TheoryData<string, PackageContent, string> InvalidCombinations => new()
    {
        { "nothing", Empty, "neither a system.js nor a pack.json" },
        { "only a manifest", Empty with { Manifest = Manifest() }, "neither a system.js nor a pack.json" },
        { "script without manifest", Empty with { Script = Script, Pack = Pack }, "no manifest.json" },
        { "plugin pack without script", Empty with { Manifest = Manifest(), Pack = Pack }, "neither a content pack nor a rule plugin" },
        { "pack that is no JSON", Empty with { Pack = "{" }, "no valid JSON" },
        {
            "compendium without script",
            Empty with { Pack = Sample().ToJsonString(), Compendium = [Compendium(OpenSample())] },
            "compendium folder but no system.js"
        },
    };

    [Theory]
    [MemberData(nameof(InvalidCombinations), DisableDiscoveryEnumeration = true)]
    public async Task RejectsEverythingThatIsNoPackage(string name, PackageContent content, string problem)
    {
        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(content));

        Assert.True(Assert.Single(exception.Problems).Contains(problem, StringComparison.Ordinal), $"{name}: {exception.Message}");
        AssertNothingWritten();
    }

    [Fact]
    public async Task TheAliasTakesContentPacksOnly()
    {
        Assert.Equal(PackageKind.ContentPack, (await Upload(ContentPack(Sample()), contentPacksOnly: true)).Kind);

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(
            async () => await Upload(Plugin(), contentPacksOnly: true));

        Assert.Contains("content packs only", Assert.Single(exception.Problems), StringComparison.Ordinal);
        Assert.Equal(0, _context.RulePlugins.AddCount);
    }

    [Fact]
    public async Task ReportsTheProblemsOfAllPartsTogetherAndWritesNothing()
    {
        var pack = OpenSample();
        pack["entries"]![1]!["sources"]![0]!["source"] = "unknown";
        var plugin = Plugin(compendium: [Compendium(pack)]) with
        {
            Pack = Pack.Replace("dnd-2024:class", "mausritter:class", StringComparison.Ordinal),
            GoldenCases = Golden.Replace("\"values\":{}", "\"values\":{\"str\":1}", StringComparison.Ordinal),
        };

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(plugin));

        Assert.Contains(exception.Problems, problem => problem.StartsWith("entry ids must start with", StringComparison.Ordinal));
        Assert.Contains(exception.Problems, problem => problem.StartsWith("golden.json: level 1: expected", StringComparison.Ordinal));
        Assert.Contains(
            exception.Problems, problem => problem.StartsWith("compendium/dnd-2024-sample: dnd-2024:spell:frost-veil", StringComparison.Ordinal));
        AssertNothingWritten();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task APluginThatIsTooLargeToStoreIsRejectedBeforeItsPacksAreWritten(bool dryRun)
    {
        var plugin = Plugin(compendium: [Compendium(OpenSample())]) with
        {
            Script = Script + new string('ä', 8 * 1024 * 1024),
        };

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(plugin, dryRun));

        Assert.Contains("larger than 15 MB", Assert.Single(exception.Problems), StringComparison.Ordinal);
        AssertNothingWritten();
    }

    [Fact]
    public async Task ChecksTheGoldenFileAlsoWhenThePluginCannotRun()
    {
        var exception = await Assert.ThrowsAsync<PackageRejectedException>(
            async () => await Upload(Plugin() with { Manifest = "{", GoldenCases = "{}" }));

        Assert.Contains(exception.Problems, problem => problem.StartsWith("the manifest is no valid JSON", StringComparison.Ordinal));
        Assert.Contains(exception.Problems, problem => problem.StartsWith("golden.json: /", StringComparison.Ordinal));
    }

    [Fact]
    public async Task ACompendiumPackBelongsToThePluginAndHasNoBooks()
    {
        var mausritter = JsonNode.Parse(SampleContentPack.Load(SampleContentPack.Mausritter).Pack)!;

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(Plugin(compendium:
        [
            Compendium(Sample(), folder: "other-name"),
            new ContentPackBundle("mausritter-sample", mausritter.ToJsonString(), Images(SampleContentPack.Mausritter)),
        ])));

        Assert.Contains("compendium/other-name: the folder must be named like the id of the pack (dnd-2024-sample)", exception.Problems);
        Assert.Contains(
            "compendium/other-name: the source sample-book must be of the kind srd, a plugin contains no books", exception.Problems);
        Assert.Contains(
            "compendium/mausritter-sample: the pack belongs to the rule system 'mausritter', the plugin to 'dnd-2024'", exception.Problems);
        AssertNothingWritten();
    }

    [Fact]
    public async Task TwoPacksOfAPackageCannotShareAnId()
    {
        var second = OpenSample();
        second["manifest"]!["id"] = "second";

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(
            Plugin(compendium: [Compendium(OpenSample()), Compendium(second, folder: "second")])));

        Assert.Contains(
            "compendium/second: dnd-2024:spell:ember-dart: the id is also used in compendium/dnd-2024-sample", exception.Problems);
        AssertNothingWritten();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AnEntryMovesFromOnePackToAnotherInOneUpload(bool isFormerOwnerFirst)
    {
        const string moved = "dnd-2024:rule:sample-rule";
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        var former = Versioned(OpenSample(), "1.1.0");
        former["entries"]!.AsArray().RemoveAt(4);
        var next = OpenSample();
        next["manifest"]!["id"] = "second";
        next["books"] = new JsonArray();
        while (next["entries"]!.AsArray().Count > 1)
        {
            next["entries"]!.AsArray().RemoveAt(0);
        }

        ContentPackBundle[] packs = [Compendium(former), Compendium(next, folder: "second")];
        var response = await Upload(
            Plugin(compendium: isFormerOwnerFirst ? packs : [.. packs.Reverse()]) with { Manifest = Manifest("1.1.0") });

        var entry = _context.Compendium.All.Single(candidate => candidate.Id.Value == moved);
        Assert.Equal(
            [("dnd-2024-sample", true), ("second", false)],
            entry.Layers.Select(layer => (layer.PackId.Value, layer.IsRemoved)).Order());
        Assert.Equal([moved], response.Details.ContentPacks.Single(pack => pack.PackId == "second").ExtendedIds);
    }

    [Fact]
    public async Task OtherContentUnderTheSameVersionIsAConflictForEveryPart()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        var saved = _context.Compendium.SavedCount;
        var changed = Plugin(compendium: [Compendium(Renamed(OpenSample()))]) with { Script = Script + " " };

        var exception = await Assert.ThrowsAsync<PackageConflictException>(async () => await Upload(changed));

        Assert.Equal(2, exception.Problems.Count);
        Assert.Contains("dnd-2024@1.0.0", exception.Problems[0], StringComparison.Ordinal);
        Assert.Contains("dnd-2024-sample 1.0.0", exception.Problems[1], StringComparison.Ordinal);
        Assert.Equal((saved, 1), (_context.Compendium.SavedCount, _context.RulePlugins.AddCount));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AChangedContentPackNeedsANewVersion(bool contentPacksOnly)
    {
        await Upload(ContentPack(Sample()));

        await Assert.ThrowsAsync<PackageConflictException>(
            async () => await Upload(ContentPack(Renamed(Sample())), contentPacksOnly: contentPacksOnly));
    }

    [Theory]
    [InlineData("1.0.0-dev.1", true)]
    [InlineData("1.0.0-beta.1", false)]
    public async Task OnlyADevelopmentVersionIsOverwritten(string version, bool isOverwritten)
    {
        _context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        var plugin = Plugin(compendium: [Compendium(Versioned(OpenSample(), version))]) with { Manifest = Manifest(version) };
        var changed = plugin with
        {
            Script = Script + " ",
            Compendium = [Compendium(Renamed(Versioned(OpenSample(), version)))],
        };
        await Upload(plugin);

        if (!isOverwritten)
        {
            var conflict = await Assert.ThrowsAsync<PackageConflictException>(async () => await Upload(changed));
            Assert.Equal(2, conflict.Problems.Count);
            return;
        }

        Assert.Equal(ImportStatus.Updated, (await Upload(changed, dryRun: true)).Status);
        Assert.Equal(Script, Assert.Single(await _context.RulePlugins.ListAsync(Token)).Script);

        var response = await Upload(changed);

        Assert.Equal((ImportStatus.Updated, 1), (response.Status, Assert.Single(response.Details.ContentPacks).Changed));
        Assert.Equal(Script + " ", Assert.Single(await _context.RulePlugins.ListAsync(Token)).Script);
    }

    [Fact]
    public async Task AnOverwrittenScriptAloneIsAnUpdate()
    {
        _context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        var plugin = Plugin(compendium: [Compendium(OpenSample())]) with { Manifest = Manifest("1.0.0-dev.1") };
        await Upload(plugin);

        Assert.Equal(ImportStatus.Updated, (await Upload(plugin with { Script = Script + " " })).Status);
        Assert.Equal(ImportStatus.Unchanged, (await Upload(plugin with { Script = Script + " " })).Status);
    }

    [Fact]
    public async Task ThePacksOfAPrereleaseAreSkippedWithAWarningUnlessPrereleasesArePreferred()
    {
        var plugin = Plugin(compendium: [Compendium(OpenSample())]) with { Manifest = Manifest("1.0.0-beta.1") };

        var response = await Upload(plugin);

        Assert.Equal(ImportStatus.Imported, response.Status);
        Assert.Empty(response.Details.ContentPacks);
        Assert.Contains(response.Warnings, warning => warning.Contains("did not import its 1 compendium pack", StringComparison.Ordinal));
        Assert.Contains(response.Warnings, warning => warning.Contains("chooses only releases", StringComparison.Ordinal));
        Assert.Equal((0, 1), (_context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));

        _context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        response = await Upload(plugin);

        Assert.Equal(ImportStatus.Updated, response.Status);
        Assert.Empty(response.Warnings);
        Assert.Equal(1, _context.ContentPacks.SavedCount);
    }

    [Theory]
    [InlineData("1.0.0-dev.1")]
    [InlineData("0.9.0-beta.1")]
    public async Task ThePacksOfAPrereleaseBelowTheHighestVersionAreSkippedWithAWarning(string version)
    {
        _context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        var response = await Upload(
            Plugin(compendium: [Compendium(Renamed(Versioned(OpenSample(), version)))]) with { Manifest = Manifest(version) });

        Assert.Empty(response.Details.ContentPacks);
        Assert.Contains(
            response.Warnings,
            warning => warning.StartsWith($"1.0.0 is installed and higher than {version}, so this server did not import the 1", StringComparison.Ordinal));
        Assert.Equal((1, 2), (_context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));
        Assert.Equal("1.0.0", Assert.Single(await _context.ContentPacks.ListAsync(Token)).Version);
    }

    [Theory]
    [InlineData("1.1.0", false)]
    [InlineData("1.1.0", true)]
    [InlineData("2.0.0", false)]
    public async Task ALowerReleaseKeepsThePacksOfTheHigherOne(string higher, bool dryRun)
    {
        await Upload(
            Plugin(compendium: [Compendium(Versioned(OpenSample(), higher))]) with { Manifest = Manifest(higher, api: "1.1") });

        var response = await Upload(Plugin(compendium: [Compendium(Renamed(OpenSample()))]), dryRun);

        Assert.Equal(ImportStatus.Imported, response.Status);
        Assert.Empty(response.Details.ContentPacks);
        Assert.Contains(
            response.Warnings,
            warning => warning.StartsWith($"{higher} is installed and higher than 1.0.0, so", StringComparison.Ordinal));
        Assert.Equal((1, dryRun ? 1 : 2), (_context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));
        Assert.Equal(higher, Assert.Single(await _context.ContentPacks.ListAsync(Token)).Version);
    }

    [Fact]
    public async Task AHigherPrereleaseDoesNotKeepAReleaseFromImportingItsPacks()
    {
        await Upload(Plugin() with { Manifest = Manifest("1.1.0-beta.1") });

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        Assert.Empty(response.Warnings);
        Assert.Single(response.Details.ContentPacks);
    }

    [Fact]
    public async Task GoldenCasesReadTheCompendiumPacksAndThenThePluginPack()
    {
        const string both = "dnd-2024:monster:cave-toad";
        const string onlyPlugin = "dnd-2024:class:fighter";
        var seen = new Dictionary<string, string?>(StringComparer.Ordinal);
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs(call =>
        {
            foreach (var id in new[] { both, onlyPlugin, "dnd-2024:monster:unknown" })
            {
                seen[id] = call.Arg<IRuleEntrySource>().Find(id)?.GetProperty("name").GetProperty("en").GetString();
            }

            return ParseJson("""{"values":{}}""");
        });

        await Upload(Plugin(compendium: [Compendium(OpenSample())]) with
        {
            Pack = Pack.Replace(
                "\"entries\":[",
                $$$""" "entries":[{"id":"{{{both}}}","type":"monster","name":{"en":"Pack Toad","de":"Pack Toad"}},""".TrimStart(),
                StringComparison.Ordinal),
        });

        Assert.Equal(["Cave Toad", "Fighter", null], seen.Values);
    }

    [Fact]
    public async Task ThePacksOfThePrereleaseWithTheHighestVersionAreImported()
    {
        _context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        var response = await Upload(
            Plugin(compendium: [Compendium(Versioned(OpenSample(), "1.1.0-dev.1"))]) with { Manifest = Manifest("1.1.0-dev.1") });

        Assert.Empty(response.Warnings);
        Assert.Equal("1.1.0-dev.1", Assert.Single(response.Details.ContentPacks).Version);
    }

    [Fact]
    public async Task TheSkippedPacksOfAPrereleaseAreStillChecked()
    {
        var pack = OpenSample();
        pack["entries"]![1]!["sources"]![0]!["source"] = "unknown";

        await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(
            Plugin(compendium: [Compendium(pack)]) with { Manifest = Manifest("1.0.0-dev.1") }));

        AssertNothingWritten();
    }

    [Fact]
    public async Task WarnsWhenAHigherVersionHidesThePrerelease()
    {
        _context.Updates = new PluginUpdatePolicy(PreferPrereleases: true);
        await Upload(Plugin());

        var hidden = await Upload(Plugin() with { Manifest = Manifest("1.0.0-dev.1") });
        var chosen = await Upload(Plugin() with { Manifest = Manifest("1.1.0-dev.1") });

        Assert.Contains("Campaigns keep 1.0.0", Assert.Single(hidden.Warnings), StringComparison.Ordinal);
        Assert.Empty(chosen.Warnings);
    }

    [Fact]
    public async Task AnInvalidPackageIsRejectedBeforeItIsAConflict()
    {
        await Upload(Plugin());

        await Assert.ThrowsAsync<PackageRejectedException>(
            async () => await Upload(Plugin() with { Script = Script + " ", GoldenCases = "{}" }));
    }

    [Fact]
    public async Task ADryRunChecksEverythingAndWritesNothing()
    {
        var plugin = Plugin(compendium: [Compendium(OpenSample())]);

        var planned = await Upload(plugin, dryRun: true);

        Assert.Equal((ImportStatus.Imported, 5), (planned.Status, planned.Details.ContentPacks[0].Added));
        Assert.Equal(ImportStatus.Imported, (await Upload(ContentPack(Sample()), dryRun: true)).Status);
        AssertNothingWritten();

        await Upload(plugin);
        Assert.Equal(ImportStatus.Unchanged, (await Upload(plugin, dryRun: true)).Status);
        await Assert.ThrowsAsync<PackageConflictException>(
            async () => await Upload(plugin with { Script = Script + " " }, dryRun: true));
    }

    [Fact]
    public async Task OnlyARealUploadOfAPluginUpdatesTheFilterValuesOfExistingEntries()
    {
        var pack = Sample();
        pack["manifest"]!.AsObject().Remove("facets");
        await Upload(ContentPack(pack));
        var saved = _context.Compendium.SavedCount;
        var plugin = Plugin() with { Pack = FacetPack(Facet("spell", "school", "School")) };

        await Upload(plugin, dryRun: true);
        Assert.Equal(saved, _context.Compendium.SavedCount);
        Assert.All(_context.Compendium.All, entry => Assert.Empty(entry.MainLayer.Facets));

        await Upload(plugin);
        Assert.Equal(2, _context.Compendium.All.Count(entry => entry.MainLayer.Facets.Count > 0));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AReplacedVersionIsUnchangedAndWritesNothing(bool dryRun)
    {
        await ReplaceThePluginAsync();

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]), dryRun);

        Assert.Equal(("dnd-2024", "1.0.0", ImportStatus.Unchanged), (response.Id, response.Version, response.Status));
        Assert.Equal(
            "The rule plugin dnd-2024@1.0.0 was replaced by dnd-2024@1.1.0, so nothing was installed. "
            + "Its compendium packs were not checked or imported, a change to them needs a higher plugin version.",
            Assert.Single(response.Warnings));
        Assert.Empty(response.Details.ContentPacks);
        Assert.Null(response.Details.Migration);
        Assert.Equal((0, 2), (_context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));
        await Assert.ThrowsAsync<PackageConflictException>(
            async () => await Upload(Plugin() with { Script = Script + " " }, dryRun));
    }

    [Fact]
    public async Task AReplacedVersionWithoutCompendiumPacksDoesNotMentionThem()
    {
        await ReplaceThePluginAsync();

        var response = await Upload(Plugin());

        Assert.Equal(
            "The rule plugin dnd-2024@1.0.0 was replaced by dnd-2024@1.1.0, so nothing was installed.",
            Assert.Single(response.Warnings));
    }

    [Fact]
    public async Task TriesTheMigrationOnlyForADryRunOfAPlugin()
    {
        var tried = await Upload(Plugin(), dryRun: true);
        var installed = await Upload(Plugin());
        var again = await Upload(Plugin(), dryRun: true);
        var pack = await Upload(ContentPack(Sample()), dryRun: true);

        Assert.Equal(new CharacterTrialCounts(0, 0, 0), tried.Details.Migration!.Characters);
        Assert.Equal((ImportStatus.Unchanged, true), (again.Status, again.Details.Migration is not null));
        Assert.Null(installed.Details.Migration);
        Assert.Null(pack.Details.Migration);
    }

    [Fact]
    public async Task TheTrialReadsTheCompendiumPacksOfTheUpload()
    {
        await StoreACharacterThatNeedsAsync(FirstEntryOf(OpenSample()));

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]), dryRun: true);

        Assert.Equal(new CharacterTrialCounts(1, 0, 0), response.Details.Migration!.Characters);
    }

    [Fact]
    public async Task TheTrialDoesNotFindTheEntriesOfARetiredPackThatTheUploadLeavesRetired()
    {
        await RetireAfterUploadAsync();
        await StoreACharacterThatNeedsAsync(FirstEntryOf(OpenSample()));

        var tried = await Upload(Plugin(compendium: [Compendium(OpenSample())]), dryRun: true);
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        Assert.Equal(new CharacterTrialCounts(0, 1, 0), tried.Details.Migration!.Characters);
        Assert.Contains(tried.Warnings, warning => warning.Contains("is retired", StringComparison.Ordinal));
        Assert.All(_context.Compendium.All, entry => Assert.True(entry.IsRemoved));
    }

    private static string FirstEntryOf(JsonNode pack) => pack["entries"]![0]!["id"]!.GetValue<string>();

    private async Task StoreACharacterThatNeedsAsync(string entryId)
    {
        var character = Character.StartForCampaign(
            CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "create", "class", MigrationScenario.State,
            PluginVersion.From("0.9.0"), WorldFactory.CreatedAt);
        await _context.Characters.AddAsync(character, Token);
        _engine.HasHookAsync(null!, null!, Token).ReturnsForAnyArgs(true);
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs(call =>
            call.ArgAt<string>(2) switch
            {
                PluginOperation.Migrate => call.ArgAt<IRuleEntrySource>(1).Find(entryId) is null
                    ? throw new RuleEngineException(
                        RuleEngineFailure.ScriptError,
                        new RulePluginScript("dnd-2024", "1.0.0", "1.0", ""),
                        PluginOperation.Migrate,
                        "Unknown entry.")
                    : ParsedElement(MigrationScenario.State),
                _ => ParsedElement("""{"values":{}}"""),
            });
    }

    private static JsonElement ParsedElement(string json) => JsonDocument.Parse(json).RootElement.Clone();

    [Fact]
    public async Task ADryRunDeletesNoVersion()
    {
        await Upload(Plugin());

        await Upload(Plugin() with { Manifest = Manifest("1.1.0") }, dryRun: true);

        Assert.Equal("dnd-2024@1.0.0", Assert.Single(await _context.RulePlugins.ListAsync(Token)).Id.Value);
        Assert.Empty(_context.RulePlugins.Removed);
    }

    [Fact]
    public async Task ASecondUploadWaitsForTheFirstEvenWhenThatFails()
    {
        var running = new TaskCompletionSource<PackageContent>();
        _archives.ReadAsync(Stream.Null, Token).Returns(running.Task, Task.FromResult(ContentPack(Sample())));

        var first = Send(new UploadPackageCommand(Stream.Null));
        var second = Send(new UploadPackageCommand(Stream.Null));

        Assert.False(second.IsCompleted);
        Assert.Single(_archives.ReceivedCalls());

        running.SetException(new InvalidOperationException("The import stopped."));

        await Assert.ThrowsAsync<InvalidOperationException>(() => first);
        Assert.Equal(ImportStatus.Imported, (await second).Status);
    }

    private const string Dart = "dnd-2024:spell:ember-dart";
    private const string Veil = "dnd-2024:spell:frost-veil";
    private const string Former = "dnd-2024:spell:cinder-dart";

    public static TheoryData<string, string, string[], string> RejectedReplacements => new()
    {
        { "an entry of the pack", Dart, [Veil], $"{Dart} replaces {Veil}, which is still an entry of this pack" },
        { "itself", Dart, [Dart], $"{Dart} replaces {Dart}, which is still an entry of this pack" },
        { "another type", Dart, ["dnd-2024:feat:old"], "which has another type or rule system" },
        { "another system", Dart, ["chess:spell:old"], "which has another type or rule system" },
    };

    [Theory]
    [MemberData(nameof(RejectedReplacements), DisableDiscoveryEnumeration = true)]
    public async Task RejectsAReplacementThePackShowsToBeWrong(string name, string entry, string[] replaces, string problem)
    {
        foreach (var dryRun in new[] { true, false })
        {
            var exception = await Assert.ThrowsAsync<PackageRejectedException>(
                async () => await Upload(ContentPack(Replacing(Sample(), entry, replaces)), dryRun));

            Assert.True(exception.Problems.Any(found => found.Contains(problem, StringComparison.Ordinal)), $"{name}: {exception.Message}");
        }

        AssertNothingWritten();
    }

    [Fact]
    public async Task ImportsAReplacementAndKeepsItWithTheLayer()
    {
        var response = await Upload(ContentPack(Replacing(Sample(), Dart, Former)));

        Assert.Empty(response.Warnings);
        Assert.Equal([Former], ReplacedBy(Dart));
    }

    [Fact]
    public async Task ANewVersionThatAddsOnlyAReplacementChangesTheEntry()
    {
        await Upload(ContentPack(Sample()));

        var response = await Upload(ContentPack(Versioned(Replacing(Sample(), Dart, Former), "1.1.0")));

        Assert.Equal((ImportStatus.Updated, 1), (response.Status, Assert.Single(response.Details.ContentPacks).Changed));
        Assert.Equal([Former], ReplacedBy(Dart));
    }

    [Fact]
    public async Task ANewVersionMayRenameItsOwnEntry()
    {
        await Upload(ContentPack(Sample()));

        var response = await Upload(ContentPack(Versioned(Renaming(Sample(), Dart, Former), "1.1.0")));

        Assert.Empty(response.Warnings);
        Assert.Equal([Dart], ReplacedBy(Former));
    }

    [Fact]
    public async Task ANewVersionMayRenameBack()
    {
        await Upload(ContentPack(Sample()));
        await Upload(ContentPack(Versioned(Renaming(Sample(), Dart, Former), "1.1.0")));

        var response = await Upload(ContentPack(Versioned(Replacing(Sample(), Dart, Former), "1.2.0")));

        Assert.Empty(response.Warnings);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RejectsTwoEntriesThatReplaceTheSameIdAcrossPacks(bool dryRun)
    {
        await Upload(ContentPack(Replacing(Sample(), Dart, Former)));

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(
            async () => await Upload(ContentPack(Replacing(Other("second", Veil), Veil, Former)), dryRun));

        var problem = Assert.Single(exception.Problems);
        Assert.Contains($"{Former} is replaced by more than one entry", problem, StringComparison.Ordinal);
        Assert.Contains(Dart, problem, StringComparison.Ordinal);
        Assert.Contains(Veil, problem, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsTwoEntriesOfOnePackThatReplaceTheSameId()
    {
        var pack = Replacing(Replacing(Sample(), Dart, Former), Veil, Former);

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(ContentPack(pack)));

        Assert.Contains("more than one entry", Assert.Single(exception.Problems), StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsACircleAcrossPacks()
    {
        await Upload(ContentPack(Replacing(Sample(), Dart, Veil + "-old")));
        await Upload(ContentPack(Replacing(Other("second", Veil), Veil, Dart)));

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(
            ContentPack(Versioned(Replacing(Sample(), Dart, Veil), "1.1.0"))));

        Assert.Contains(exception.Problems, problem => problem.StartsWith("the replacements form a circle", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task WarnsWhenAnotherPackStillHasTheReplacedId(bool dryRun)
    {
        await Upload(ContentPack(Other("second", Veil)));

        var response = await Upload(
            ContentPack(Renaming(Replacing(Sample(), Dart, Veil), Veil, "dnd-2024:spell:rime-veil", keepsFormer: false)), dryRun);

        var warning = Assert.Single(response.Warnings);
        Assert.Contains($"{Veil} is still an entry of the content pack second", warning, StringComparison.Ordinal);
    }

    [Fact]
    public async Task WarnsWhenAPackBringsAnIdThatAnotherPackReplaces()
    {
        await Upload(ContentPack(Replacing(Sample(), Dart, Former)));

        var response = await Upload(ContentPack(Renaming(Other("second", Veil), Veil, Former, keepsFormer: false)));

        Assert.Contains($"{Former} is still an entry of the content pack second", Assert.Single(response.Warnings), StringComparison.Ordinal);
    }

    [Fact]
    public async Task WarnsWhenThePluginPackStillHasTheReplacedId()
    {
        await Upload(Plugin());

        var response = await Upload(ContentPack(Replacing(
            WithEntry(Sample(), "dnd-2024:class:warrior", "class"), "dnd-2024:class:warrior", "dnd-2024:class:fighter")));

        Assert.Contains("is still an entry of the rule plugin dnd-2024", Assert.Single(response.Warnings), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ChecksTheCompendiumPacksOfAPluginTogether(bool dryRun)
    {
        var second = OpenSample();
        second["manifest"]!["id"] = "second";
        KeepOnly(second, Veil);
        var plugin = Plugin(compendium:
        [
            Compendium(Replacing(Renaming(OpenSample(), Veil, "dnd-2024:spell:rime-veil", keepsFormer: false), Dart, Former)),
            Compendium(Replacing(second, Veil, Former), "second"),
        ]);

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(plugin, dryRun));

        Assert.Contains("more than one entry", Assert.Single(exception.Problems), StringComparison.Ordinal);
        AssertNothingWritten();
    }

    [Fact]
    public async Task ChecksThePackOfAPluginTogetherWithItsCompendium()
    {
        var plugin = Plugin(compendium: [Compendium(Replacing(OpenSample(), Dart, Former))]) with
        {
            Pack = ReplacingFighter(Former),
        };

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(plugin));

        Assert.Contains(exception.Problems, problem => problem.Contains("another type or rule system", StringComparison.Ordinal));
        Assert.Contains(exception.Problems, problem => problem.Contains("more than one entry", StringComparison.Ordinal));
    }

    [Fact]
    public async Task RejectsAPluginPackThatReplacesItsOwnEntry()
    {
        var plugin = Plugin() with { Pack = ReplacingFighter("dnd-2024:class:fighter") };

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(plugin));

        Assert.Contains("still an entry of this pack", Assert.Single(exception.Problems), StringComparison.Ordinal);
    }

    private static string ReplacingFighter(string former)
    {
        var pack = JsonNode.Parse(Pack)!;
        pack["entries"]![0]!["replaces"] = new JsonArray(former);
        return pack.ToJsonString();
    }

    private IEnumerable<string> ReplacedBy(string id) =>
        Assert.Single(_context.Compendium.All, entry => entry.Id.Value == id).Layers
            .SelectMany(layer => layer.Replaces)
            .Select(replaced => replaced.Value);

    private static JsonNode Entry(JsonNode pack, string id) =>
        pack["entries"]!.AsArray().Single(entry => entry!["id"]!.GetValue<string>() == id)!;

    private static JsonNode Replacing(JsonNode pack, string id, params string[] former)
    {
        Entry(pack, id)["replaces"] = new JsonArray([.. former.Select(value => JsonValue.Create(value))]);
        return pack;
    }

    private static JsonNode Renaming(JsonNode pack, string id, string renamed, bool keepsFormer = true)
    {
        if (keepsFormer)
        {
            Replacing(pack, id, id);
        }

        Entry(pack, id)["id"] = renamed;
        return pack;
    }

    private static void KeepOnly(JsonNode pack, string id)
    {
        var entries = pack["entries"]!.AsArray();
        for (var index = entries.Count - 1; index >= 0; index--)
        {
            if (entries[index]!["id"]!.GetValue<string>() != id)
            {
                entries.RemoveAt(index);
            }
        }

        pack.AsObject().Remove("books");
    }

    private static JsonNode Other(string packId, string id)
    {
        var pack = Sample();
        pack["manifest"]!["id"] = packId;
        KeepOnly(pack, id);
        return pack;
    }

    private static JsonNode WithEntry(JsonNode pack, string id, string type)
    {
        var entry = pack["entries"]![0]!.DeepClone();
        entry["id"] = id;
        entry["type"] = type;
        entry.AsObject().Remove("data");
        pack["entries"]!.AsArray().Add(entry);
        return pack;
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task RefusesTheUploadOfAPackThatCameWithAPlugin(bool dryRun, bool contentPacksOnly)
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        var saved = Saved();

        var exception = await Assert.ThrowsAsync<PackageRejectedException>(
            async () => await Upload(ContentPack(OpenSample()), dryRun, contentPacksOnly));

        Assert.Equal(
            "the content pack dnd-2024-sample comes with the rule plugin dnd-2024, so it cannot be uploaded on its own. "
            + "Upload a new version of the plugin instead",
            Assert.Single(exception.Problems));
        Assert.Equal(saved, Saved());
        Assert.Equal(PackOrigin.Plugin, (await StoredPack()).Origin);
    }

    [Fact]
    public async Task RefusesAChangedHigherVersionOfAPackThatCameWithAPluginWhileThePluginStillUpdatesIt()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        var changed = Versioned(Renamed(OpenSample()), "2.0.0");

        await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(ContentPack(changed)));
        Assert.Equal("1.0.0", (await StoredPack()).Version);

        await Upload(Plugin(compendium: [Compendium(changed)]) with { Manifest = Manifest("1.1.0") });

        var pack = await StoredPack();
        Assert.Equal(("2.0.0", true), (pack.Version, pack.ComesWithPlugin));
    }

    [Fact]
    public async Task APackThatANewPluginVersionNoLongerBringsCanBeUploadedOnItsOwn()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        await Upload(Plugin() with { Manifest = Manifest("1.1.0") });
        Assert.False((await StoredPack()).ComesWithPlugin);

        await Upload(ContentPack(OpenSample()));

        var pack = await StoredPack();
        Assert.Equal((PackOrigin.ContentPack, false, null), (pack.Origin, pack.ComesWithPlugin, pack.ReleasedByPluginAt));
    }

    [Theory]
    [InlineData("1.2.0", true)]
    [InlineData("1.0.0", false)]
    [InlineData("1.2.0-beta.1", false)]
    public async Task OnlyARealUploadOfAHighestAcceptedPluginVersionReleasesAPack(string version, bool dryRun)
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]) with { Manifest = Manifest("1.1.0") });

        await Upload(Plugin() with { Manifest = Manifest(version) }, dryRun);

        Assert.True((await StoredPack()).ComesWithPlugin);
        await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(ContentPack(OpenSample())));
    }

    [Fact]
    public async Task APluginThatCannotBeInstalledReleasesNothing()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        _sender.Send(Arg.Any<InstallRulePluginCommand>(), Arg.Any<CancellationToken>())
            .Returns<InstallRulePluginResponse>(_ => throw new InvalidOperationException("The install stopped."));

        await Assert.ThrowsAsync<InvalidOperationException>(
            async () => await Upload(Plugin() with { Manifest = Manifest("1.1.0") }));

        Assert.True((await StoredPack()).ComesWithPlugin);
    }

    [Fact]
    public async Task APluginTakesAReleasedPackBackWhenItBringsItAgain()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));
        await Upload(Plugin() with { Manifest = Manifest("1.1.0") });

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]) with { Manifest = Manifest("1.2.0") });

        Assert.Equal(ImportStatus.Unchanged, Assert.Single(response.Details.ContentPacks).Status);
        Assert.True((await StoredPack()).ComesWithPlugin);
        await Assert.ThrowsAsync<PackageRejectedException>(async () => await Upload(ContentPack(OpenSample())));
    }

    [Fact]
    public async Task APluginOfAnotherSystemReleasesNothing()
    {
        await Upload(Plugin(compendium: [Compendium(OpenSample())]));

        await Upload(Plugin() with
        {
            Manifest = Manifest(id: "chess"),
            Pack = Pack.Replace("dnd-2024", "chess", StringComparison.Ordinal),
        });

        Assert.True((await StoredPack()).ComesWithPlugin);
    }

    private (int, int, int) Saved() =>
        (_context.ContentPacks.SavedCount, _context.Compendium.SavedCount, _context.BookContent.SavedCount);

    private async Task<ContentPack> StoredPack() => Assert.Single(await _context.ContentPacks.ListAsync(Token));

    private static PackageContent Empty => new(null, null, null, null, new Dictionary<string, byte[]>(), []);

    private static PackageContent Plugin(IReadOnlyList<ContentPackBundle>? compendium = null) =>
        Empty with { Manifest = Manifest(), Script = Script, Pack = Pack, GoldenCases = Golden, Compendium = compendium ?? [] };

    private static PackageContent ContentPack(JsonNode pack) =>
        Empty with { Pack = pack.ToJsonString(), Images = Images(SampleContentPack.Dnd) };

    private static ContentPackBundle Compendium(JsonNode pack, string folder = "dnd-2024-sample") =>
        new(folder, pack.ToJsonString(), Images(SampleContentPack.Dnd));

    private static IReadOnlyDictionary<string, byte[]> Images(string sample) => SampleContentPack.Load(sample).Images;

    private static JsonNode Sample() => JsonNode.Parse(SampleContentPack.Load(SampleContentPack.Dnd).Pack)!;

    private static JsonNode OpenSample()
    {
        var pack = Sample();
        foreach (var source in pack["manifest"]!["sources"]!.AsArray())
        {
            source!["kind"] = "srd";
        }

        return pack;
    }

    private static JsonNode Versioned(JsonNode pack, string version)
    {
        pack["manifest"]!["version"] = version;
        return pack;
    }

    private static JsonNode Renamed(JsonNode pack)
    {
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";
        return pack;
    }

    private async Task ReplaceThePluginAsync()
    {
        _context.PublishedStudios.Has("0.10.0", "1.0");
        await Upload(Plugin());
        await Upload(Plugin() with { Manifest = Manifest("1.1.0") });
        await _context.FinishMigrationsAsync();
    }

    private async Task RetireAfterUploadAsync()
    {
        await Upload(ContentPack(Sample()));
        await _context.ContentPackRetirements.RetireAsync(SampleContentPack.Dnd, "en", Token);
    }

    private void AssertNothingWritten()
    {
        Assert.Equal(
            (0, 0, 0, 0),
            (_context.Compendium.SavedCount, _context.BookContent.SavedCount, _context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));
        Assert.DoesNotContain(
            _context.Images.ReceivedCalls(), call => call.GetMethodInfo().Name == nameof(_context.Images.SaveAsync));
    }

    private async Task<UploadPackageResponse> Upload(PackageContent content, bool dryRun = false, bool contentPacksOnly = false)
    {
        _archives.ReadAsync(Stream.Null, Token).Returns(content);
        _archives.ClearReceivedCalls();
        return await Send(new UploadPackageCommand(Stream.Null, dryRun, contentPacksOnly));
    }

    private async Task<UploadPackageResponse> Send(UploadPackageCommand command) =>
        await new UploadPackageCommandHandler(
                _context.Policy, _archives, _context.ContentPackImporter, _context.PluginCompendium,
                _context.RulePluginInstaller, new GoldenCaseRunner(_engine), _context.RulePlugins,
                _context.Updates, _context.MigrationTrial(_engine), _context.Clock, _context.WriteLock,
                _context.MigrationRuns, _sender)
            .Handle(command, Token);
}
