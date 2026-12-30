using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Queries.GetCharacterWorkflow;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class OfferedEntriesTests(ITestOutputHelper output)
{
    private static readonly JsonElement Shared = ParseJson(File.ReadAllText(
        Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/offered-entries-cases.json")));

    private static readonly string System = Text(Shared, "systemId");

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly List<(string Operation, JsonElement Request)> _requests = [];

    public static TheoryData<string> Names =>
        [.. Shared.GetProperty("cases").EnumerateArray().Select(offerCase => Text(offerCase, "name"))];

    [Theory]
    [MemberData(nameof(Names))]
    public async Task OffersTheSharedCasesLikeTheClient(string name)
    {
        var offerCase = Shared.GetProperty("cases").EnumerateArray().Single(candidate => Text(candidate, "name") == name);
        var asked = offerCase.GetProperty("asked").EnumerateArray().ToList();
        var character = Prepare(offerCase);

        await new GetCharacterWorkflowQueryHandler(
                _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.CharacterRuleEngine(_engine), _context.Policy)
            .Handle(
                new GetCharacterWorkflowQuery(character.Id, Text(offerCase, "step"), null, null, 0, 0),
                TestContext.Current.CancellationToken);

        var options = OfferedIn(PluginOperation.Options);
        var checks = OfferedIn(PluginOperation.ValidateStep);
        if (asked.Count == 0)
        {
            Assert.Equal([null], options);
            Assert.Equal([null], checks);
            return;
        }

        Assert.Equal(asked.Count, options.Count);
        Assert.All(options.Zip(asked), pair => AssertSame(pair.Second, pair.First));
        AssertSame(asked[^1], Assert.Single(checks));
    }

    [Theory(Explicit = true)]
    [InlineData(1, 1)]
    [InlineData(20, 500)]
    [InlineData(40, 1_000)]
    public void MeasuresTheSchemaOfARequestWithOfferedEntries(int choices, int ids)
    {
        string[] offered = [.. Enumerable.Range(0, ids).Select(id => $"offers:trinket:invented-trinket-{id:D5}")];
        var request = JsonSerializer.SerializeToElement(new
        {
            workflow = "create",
            step = "trinkets",
            character = new { systemId = "offers", values = new { }, choices = new { }, entries = Array.Empty<object>() },
            offered = Enumerable.Range(0, choices).ToDictionary(choice => $"create#pick-{choice}", _ => offered),
        });
        var samples = new List<double>();
        for (var run = 0; run < 15; run++)
        {
            var start = Stopwatch.GetTimestamp();
            Assert.Empty(RulePluginSchemas.Errors(RulePluginSchemas.StepRequest, request));
            samples.Add(Stopwatch.GetElapsedTime(start).TotalMilliseconds);
        }

        output.WriteLine($"{choices} choices x {ids} ids: schema {samples.Order().ElementAt(7):F1} ms (median of 15)");
    }

    private static void AssertSame(JsonElement expected, JsonElement? actual) =>
        Assert.True(JsonElement.DeepEquals(expected, actual!.Value), $"Expected {expected}, got {actual}");

    private List<JsonElement?> OfferedIn(string operation) =>
    [
        .. _requests.Where(request => request.Operation == operation)
            .Select(request => request.Request.TryGetProperty("offered", out var offered) ? offered : (JsonElement?)null),
    ];

    private Character Prepare(JsonElement offerCase)
    {
        var plugin = PluginOf(System, pack: Shared.GetProperty("pack").GetRawText());
        var manifest = JsonNode.Parse(plugin.ManifestJson)!;
        manifest["offeredEntries"] = offerCase.GetProperty("offeredEntries").GetBoolean();
        _context.Has(RulePlugin.Install(
            plugin.Manifest, manifest.ToJsonString(), plugin.Script, plugin.Pack, WorldFactory.CreatedAt));
        _context.SourceAccess.System = RuleSystemId.From(System);
        _context.SourceAccess.OwnsBooks = true;
        _context.SourceAccess.UnlockedBooks.Add(Text(Shared, "openBook"));
        foreach (var entry in Shared.GetProperty("stored").EnumerateArray())
        {
            _context.Compendium.Seed(CompendiumEntryFactory.Entry(
                Text(entry, "id"),
                sources: [new EntrySource(Text(entry, "book"), SourceKind.Book, null)],
                tags: [.. entry.GetProperty("tags").EnumerateArray().Select(tag => tag.GetString()!)]));
        }

        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), Arg.Any<string>(), Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => Answer((string)call[2], (JsonElement)call[3], offerCase.GetProperty("answer")));

        var state =
            $$"""{"systemId":"{{System}}","level":1,"values":{},"choices":{},"entries":[{"id":"fog-market:stall:lantern-stall"}]}""";
        var character = Character.Start(
            campaignId: null, _context.SignedIn, RuleSystemId.From(System), Text(offerCase, "workflow"),
            Text(offerCase, "step"), state, StateVersions.Current, WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, TestContext.Current.CancellationToken);
        return character;
    }

    private JsonElement Answer(string operation, JsonElement request, JsonElement options)
    {
        _requests.Add((operation, request.Clone()));
        return operation switch
        {
            PluginOperation.Options => options,
            PluginOperation.ValidateStep => ParseJson("[]"),
            _ => ParseJson("{}"),
        };
    }

    private static string Text(JsonElement element, string property) => element.GetProperty(property).GetString()!;
}
