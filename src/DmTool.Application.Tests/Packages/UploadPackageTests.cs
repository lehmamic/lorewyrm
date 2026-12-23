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
    [InlineData("1.0.0")]
    [InlineData("1.0.0-dev.1")]
    public async Task InstallsASystemOutsideTheCatalogTogetherWithItsCompendiumPacks(string version)
    {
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

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AReplacedVersionIsUnchangedAndWritesNothing(bool dryRun)
    {
        await Upload(Plugin());
        await Upload(Plugin() with { Manifest = Manifest("1.1.0") });

        var response = await Upload(Plugin(compendium: [Compendium(OpenSample())]), dryRun);

        Assert.Equal(("dnd-2024", "1.0.0", ImportStatus.Unchanged), (response.Id, response.Version, response.Status));
        Assert.Equal(
            "The rule plugin dnd-2024@1.0.0 was replaced by dnd-2024@1.1.0, so nothing was installed. "
            + "Its compendium packs were not checked or imported, a change to them needs a higher plugin version.",
            Assert.Single(response.Warnings));
        Assert.Empty(response.Details.ContentPacks);
        Assert.Equal((0, 2), (_context.ContentPacks.SavedCount, _context.RulePlugins.AddCount));
        await Assert.ThrowsAsync<PackageConflictException>(
            async () => await Upload(Plugin() with { Script = Script + " " }, dryRun));
    }

    [Fact]
    public async Task AReplacedVersionWithoutCompendiumPacksDoesNotMentionThem()
    {
        await Upload(Plugin());
        await Upload(Plugin() with { Manifest = Manifest("1.1.0") });

        var response = await Upload(Plugin());

        Assert.Equal(
            "The rule plugin dnd-2024@1.0.0 was replaced by dnd-2024@1.1.0, so nothing was installed.",
            Assert.Single(response.Warnings));
    }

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

    private static JsonNode Renamed(JsonNode pack)
    {
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";
        return pack;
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
                _context.Policy, _archives, _context.ContentPackImporter, _context.RulePluginInstaller, new GoldenCaseRunner(_engine), _sender)
            .Handle(command, Token);
}
