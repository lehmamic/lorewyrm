using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Application.Packages.Commands.UploadPackage;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Testing;
using Mediator;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Packages;

public sealed class SharedPackOverviewTests
{
    private const string FieldGuide = "field-guide";
    private const string OpenRules = "open-rules";

    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
                Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/pack-overview-cases.json")))
            .RootElement.EnumerateArray(),
    ];

    private readonly HandlerContext _context = new();
    private readonly IPackageArchiveReader _archives = Substitute.For<IPackageArchiveReader>();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly ISender _sender = Substitute.For<ISender>();

    public SharedPackOverviewTests()
    {
        _context.CurrentUser.IsPackagePublisher.Returns(true);
        _sender.Send(Arg.Any<InstallRulePluginCommand>(), Arg.Any<CancellationToken>()).Returns(call =>
            new InstallRulePluginCommandHandler(_context.Policy, _context.RulePluginInstaller)
                .Handle(call.Arg<InstallRulePluginCommand>(), Token));
    }

    public static TheoryData<string> Names => [.. Cases.Select(item => item.GetProperty("name").GetString()!)];

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [MemberData(nameof(Names))]
    public async Task EveryUploadComparesTheSharedCaseAsTheCliDoes(string name)
    {
        var item = Find(name);
        await UploadAsync(Plugin(item));

        AssertOverview(item, OfPack(await UploadAsync(Book(item), dryRun: true)));
        AssertOverview(item, OfPack(await UploadAsync(Book(item))));
        AssertOverview(item, OfPack(await UploadAsync(Book(item))));
        AssertOverview(item, Assert.Single((await UploadAsync(Plugin(item), dryRun: true)).Details.InstalledPacks!));
    }

    [Theory]
    [MemberData(nameof(Names))]
    public async Task ADryRunOfAPluginComparesWithTheFreeRulesItBrings(string name)
    {
        var item = Find(name);
        await UploadAsync(Book(item));

        var response = await UploadAsync(Plugin(item), dryRun: true);

        AssertOverview(item, Assert.Single(response.Details.InstalledPacks!));
        Assert.DoesNotContain(_context.Compendium.All, entry => entry.SrdOfPlugin is not null);
    }

    [Fact]
    public async Task ADryRunOfAPluginNamesEveryInstalledPackThatIsNotRetired()
    {
        var item = Cases[0];
        await UploadAsync(Plugin(item));
        await UploadAsync(Book(item, "second"));
        await UploadAsync(Book(item));
        await UploadAsync(Book(item, "retired"));
        await _context.ContentPackRetirements.RetireAsync("retired", "en", Token);

        var response = await UploadAsync(Plugin(item), dryRun: true);

        Assert.Equal([FieldGuide, "second"], response.Details.InstalledPacks!.Select(pack => pack.PackId));
        Assert.All(response.Details.InstalledPacks!, pack => Assert.Equal(1, pack.Entries));
        Assert.Null(Assert.Single(response.Details.ContentPacks).Overview);
        Assert.Null(OfPack(await UploadAsync(Book(item, "retired"))));
    }

    [Theory]
    [InlineData("0.9.0")]
    [InlineData("2.0.0-dev.1")]
    [InlineData("2.0.0")]
    public async Task ADryRunComparesWithTheFreeRulesOfThePackageWhateverItsVersion(string version)
    {
        var item = Cases[0];
        await UploadAsync(Plugin(item));
        await UploadAsync(Book(item));
        var bundle = new ContentPackBundle(
            OpenRules, Pack(JsonSerializer.SerializeToElement(Array.Empty<object>()), OpenRules, [Source(OpenRules, "srd")], "2.0.0"), Images);

        var response = await UploadAsync(
            Plugin(item) with { Manifest = Manifest(version), Compendium = [bundle] }, dryRun: true);

        Assert.Equal(0, Assert.Single(response.Details.InstalledPacks!).Entries);
    }

    [Fact]
    public async Task ARealUploadOfAPluginComparesNothing()
    {
        await UploadAsync(Book(Cases[0]));

        Assert.Null((await UploadAsync(Plugin(Cases[0]))).Details.InstalledPacks);
    }

    private static JsonElement Find(string name) => Cases.Single(item => item.GetProperty("name").GetString() == name);

    private static PackOverviewResponse? OfPack(UploadPackageResponse response) =>
        Assert.Single(response.Details.ContentPacks).Overview;

    private static void AssertOverview(JsonElement item, PackOverviewResponse? actual)
    {
        var (expected, json) = (item.GetProperty("expected"), JsonSerializer.SerializeToElement(actual, JsonSerializerOptions.Web));
        Assert.True(JsonElement.DeepEquals(expected, json), $"expected {expected.GetRawText()}, got {json.GetRawText()}");
    }

    private static PackageContent Plugin(JsonElement item) =>
        new(
            Manifest(),
            Script,
            item.GetProperty("plugin").GetRawText(),
            null,
            new Dictionary<string, byte[]>(),
            [new ContentPackBundle(OpenRules, Pack(item.GetProperty("srd"), OpenRules, [Source(OpenRules, "srd")]), Images)]);

    private static PackageContent Book(JsonElement item, string id = FieldGuide) =>
        new(
            null,
            null,
            Pack(item.GetProperty("entries"), id, [Source(FieldGuide, "book"), Source("atlas", "book"), Source(OpenRules, "srd")]),
            null,
            Images,
            []);

    private static IReadOnlyDictionary<string, byte[]> Images => SampleContentPack.Load(SampleContentPack.Dnd).Images;

    private static object Source(string id, string kind) => new { id, kind, name = new { en = id, de = id }, license = "CC-BY-4.0" };

    private static string Pack(JsonElement entries, string id, object[] sources, string version = "1.0.0")
    {
        var content = JsonNode.Parse(entries.GetRawText())!.AsArray();
        foreach (var entry in content)
        {
            entry!["untranslated"] = new JsonArray("en", "de");
        }

        return JsonSerializer.Serialize(new
        {
            manifest = new
            {
                id,
                system = "dnd-2024",
                version,
                schemaVersion = 1,
                originalLanguage = "en",
                languages = new[] { "en", "de" },
                sources,
            },
            entries = content,
        });
    }

    private async Task<UploadPackageResponse> UploadAsync(PackageContent content, bool dryRun = false)
    {
        _archives.ReadAsync(Stream.Null, Token).Returns(content);
        return await new UploadPackageCommandHandler(
                _context.Policy, _archives, _context.ContentPackImporter, _context.PluginCompendium,
                _context.RulePluginInstaller, new GoldenCaseRunner(_engine), _context.RulePlugins,
                _context.Updates, _context.MigrationTrial(_engine), _context.Clock, _context.WriteLock,
                _context.MigrationRuns, _sender)
            .Handle(new UploadPackageCommand(Stream.Null, dryRun), Token);
    }
}
