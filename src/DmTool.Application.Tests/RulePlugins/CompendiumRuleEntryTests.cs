using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Packages.Commands.UploadPackage;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using Mediator;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class CompendiumRuleEntryTests
{
    private const string Dart = "dnd-2024:spell:ember-dart";

    private static readonly JsonElement[] Cases =
    [
        .. ParseJson(File.ReadAllText(
                Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/rule-entry-cases.json")))
            .EnumerateArray(),
    ];

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    public static TheoryData<string> Names => [.. Cases.Select(ruleCase => ruleCase.GetProperty("name").GetString()!)];

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [MemberData(nameof(Names))]
    public async Task GivesGoldenCasesAndSessionsTheSharedCases(string name)
    {
        var ruleCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var entry = ruleCase.GetProperty("entry");
        var id = entry.GetProperty("id").GetString()!;
        var expected = ruleCase.GetProperty("expected");

        var golden = await UploadAsync(entry, id);
        var session = await (await SessionAsync(SourceAccess.OnlyOpen)).FindEntryAsync(id, Token);

        AssertEntry(expected, golden);
        AssertEntry(expected, session);
    }

    [Theory]
    [InlineData(true, true, "Book text.")]
    [InlineData(false, true, "Open text.")]
    [InlineData(true, false, "Book text.")]
    [InlineData(false, false, null)]
    public async Task GivesOnlyTheTextTheReaderMayRead(bool unlocked, bool hasOpenLayer, string? text)
    {
        EntryLayer[] layers = hasOpenLayer ? [SrdLayer(), Layer()] : [Layer()];
        await _context.Compendium.SaveAsync([Layered(Dart, layers)], Token);
        _context.Has(Plugin("1.0.0"));
        var access = unlocked
            ? new SourceAccess(new HashSet<BookId> { BookId.Of(RuleSystemCatalog.DnD2024, Book) })
            : SourceAccess.OnlyOpen;

        var found = await (await SessionAsync(access)).FindEntryAsync(Dart, Token);

        Assert.Equal(text, found?.GetProperty("description").GetProperty("en").GetString());
    }

    private static void AssertEntry(JsonElement expected, JsonElement? actual) =>
        Assert.True(
            actual is { } found && JsonElement.DeepEquals(expected, found),
            $"expected {expected.GetRawText()}, got {actual?.GetRawText()}");

    private async Task<CharacterRuleSession> SessionAsync(SourceAccess access) =>
        _context.CharacterRuleEngine(_engine).Open(
            (RuleSystemCatalog.DnD2024, 1), Assert.Single(await _context.RulePlugins.ListAsync(Token)), access);

    private async Task<JsonElement?> UploadAsync(JsonElement entry, string id)
    {
        JsonElement? seen = null;
        _context.CurrentUser.IsPackagePublisher.Returns(true);
        _engine.InvokeAsync(null!, null!, null!, default, 0, null!, Token).ReturnsForAnyArgs(call =>
        {
            seen = call.Arg<IRuleEntrySource>().Find(id);
            return ParseJson("""{"values":{}}""");
        });

        var sources = entry.GetProperty("sources").EnumerateArray()
            .Concat(entry.TryGetProperty("variants", out var variants) ? [.. variants.EnumerateArray()] : [])
            .Select(source => source.GetProperty("source").GetString()!)
            .Distinct()
            .Select(source => (JsonNode)new JsonObject
            {
                ["id"] = source,
                ["kind"] = "srd",
                ["name"] = new JsonObject { ["en"] = source, ["de"] = source },
                ["license"] = "CC-BY-4.0",
            });
        var pack = new JsonObject
        {
            ["manifest"] = new JsonObject
            {
                ["id"] = "invented",
                ["system"] = "dnd-2024",
                ["version"] = "1.0.0",
                ["schemaVersion"] = 1,
                ["originalLanguage"] = "en",
                ["languages"] = new JsonArray("en", "de"),
                ["sources"] = new JsonArray([.. sources]),
            },
            ["entries"] = new JsonArray(JsonNode.Parse(entry.GetRawText())),
        };
        var images = SampleContentPack.Load(SampleContentPack.Dnd).Images;
        var archives = Substitute.For<IPackageArchiveReader>();
        archives.ReadAsync(Stream.Null, Token).Returns(new PackageContent(
            Manifest(),
            Script,
            Pack,
            """[{"name":"level 1","operation":"deriveStats","seed":0,"input":{},"expected":{"values":{}}}]""",
            new Dictionary<string, byte[]>(),
            [new ContentPackBundle("invented", pack.ToJsonString(), images)]));
        var sender = Substitute.For<ISender>();
        sender.Send(Arg.Any<InstallRulePluginCommand>(), Arg.Any<CancellationToken>()).Returns(call =>
            new InstallRulePluginCommandHandler(_context.Policy, _context.RulePluginInstaller)
                .Handle(call.Arg<InstallRulePluginCommand>(), Token));

        await new UploadPackageCommandHandler(
                _context.Policy, archives, _context.ContentPackImporter, _context.PluginCompendium,
                _context.RulePluginInstaller, new GoldenCaseRunner(_engine), _context.RulePlugins,
                _context.Updates, _context.MigrationTrial(_engine), _context.Clock, _context.WriteLock,
                _context.MigrationRuns, sender)
            .Handle(new UploadPackageCommand(Stream.Null), Token);

        return seen;
    }
}
