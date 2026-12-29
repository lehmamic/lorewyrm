using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class SharedEntryCompletionTests
{
    private const string FieldGuide = "field-guide";
    private const string OpenRules = "open-rules";

    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
                Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/entry-completion-cases.json")))
            .RootElement.EnumerateArray(),
    ];

    private readonly HandlerContext _context = new();

    public static TheoryData<string> Names => [.. Cases.Select(item => item.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public async Task CompletesTheSharedCaseAsTheCliDoes(string name)
    {
        var item = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        await ImportAsync(item.GetProperty("srd"), OpenRules, [Source(OpenRules, "srd")], new PluginPackRules(OpenRules, null));
        await ImportAsync(item.GetProperty("book"), FieldGuide, [Source(FieldGuide, "book"), Source(OpenRules, "srd")], rules: null);
        var entry = Assert.Single(_context.Compendium.All);

        var reading = entry.Read(new SourceAccess(new HashSet<BookId> { BookId.Of(entry.SystemId, FieldGuide) }));

        var (expected, actual) = (item.GetProperty("expected"), reading.ToRuleEntry());
        Assert.True(JsonElement.DeepEquals(expected, actual), $"expected {expected.GetRawText()}, got {actual.GetRawText()}");
        Assert.Equal(
            item.GetProperty("parts").EnumerateArray().Select(part => part.GetString()!).Order(StringComparer.Ordinal),
            (reading.Completion?.Parts ?? []).Order(StringComparer.Ordinal));
    }

    private static object Source(string id, string kind) => new { id, kind, name = new { en = id, de = id }, license = "CC-BY-4.0" };

    private async Task ImportAsync(JsonElement entry, string id, object[] sources, PluginPackRules? rules)
    {
        var content = JsonNode.Parse(entry.GetRawText())!;
        content["untranslated"] = new JsonArray("en", "de");
        var pack = JsonSerializer.Serialize(new
        {
            manifest = new
            {
                id,
                system = "dnd-2024",
                version = "1.0.0",
                schemaVersion = 1,
                originalLanguage = "en",
                languages = new[] { "en", "de" },
                sources,
            },
            entries = new[] { content },
        });
        var token = TestContext.Current.CancellationToken;
        var import = await _context.ContentPackImporter.PrepareAsync(
            new ImportContentPackCommand(pack, new Dictionary<string, byte[]>()), rules, token);
        await _context.ContentPackImporter.ApplyAsync(import, token);
    }
}
