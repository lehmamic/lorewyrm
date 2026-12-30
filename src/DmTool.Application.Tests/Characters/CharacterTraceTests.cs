using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters.Workflows;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterTraceTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/trace-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(traceCase => traceCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public async Task TracesTheSharedCasesLikeTheClient(string name)
    {
        var traceCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var entries = traceCase.GetProperty("entries").EnumerateArray()
            .SelectMany(entry => PluginTexts.Strings(entry, "replaces")
                .Prepend(entry.GetProperty("id").GetString()!)
                .Select(id => (Id: id, Entry: entry)))
            .ToDictionary(found => found.Id, found => found.Entry);
        var character = traceCase.GetProperty("character");
        var levels = EntryLevels.Of(traceCase);
        var loaded = new HashSet<string>();
        Task<JsonElement?> FindAsync(string id)
        {
            Assert.Contains(id, loaded);
            return Task.FromResult<JsonElement?>(entries.TryGetValue(id, out var entry) ? entry : null);
        }

        Task LoadAsync(IReadOnlyCollection<string> ids)
        {
            loaded.UnionWith(ids);
            return Task.CompletedTask;
        }

        var traced = await CharacterTrace.OfAsync(character, FindAsync, levels, LoadAsync);

        var actual = new JsonArray([.. traced.Select(found => (JsonNode)new JsonObject
        {
            ["id"] = found.Id,
            ["known"] = found.Entry is not null,
            ["level"] = found.Level,
            ["sources"] = new JsonArray([.. found.Sources.Select(Source)]),
            ["choices"] = new JsonArray([.. found.Choices.Select(choice => (JsonNode)choice.Key)]),
        })]);
        Assert.True(
            JsonNode.DeepEquals(JsonNode.Parse(traceCase.GetProperty("expected").GetRawText()), actual),
            actual.ToJsonString());

        if (traceCase.TryGetProperty("openChoices", out _))
        {
            loaded.Clear();
            var open = await CharacterTrace.OpenChoicesAsync(character, FindAsync, levels, LoadAsync);
            Assert.Equal(PluginTexts.Strings(traceCase, "openChoices"), open.Select(choice => choice.Key));
        }
    }

    private static JsonNode Source(EntryOrigin origin)
    {
        var source = new JsonObject { ["from"] = origin.From, ["root"] = origin.Root };
        if (origin.Role is { } role)
        {
            source["role"] = role;
        }

        if (origin.Pick > 1)
        {
            source["pick"] = origin.Pick;
        }

        return source;
    }
}
