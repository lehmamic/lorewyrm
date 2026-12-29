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
            .ToDictionary(entry => entry.GetProperty("id").GetString()!);

        var traced = await CharacterTrace.OfAsync(
            traceCase.GetProperty("character"),
            id => Task.FromResult<JsonElement?>(entries.TryGetValue(id, out var entry) ? entry : null));

        var actual = new JsonArray([.. traced.Select(found => (JsonNode)new JsonObject
        {
            ["id"] = found.Id,
            ["known"] = found.Entry is not null,
            ["sources"] = new JsonArray([.. found.Sources.Select(Source)]),
            ["choices"] = new JsonArray([.. found.Choices.Select(choice => (JsonNode)choice.Key)]),
        })]);
        Assert.True(
            JsonNode.DeepEquals(JsonNode.Parse(traceCase.GetProperty("expected").GetRawText()), actual),
            actual.ToJsonString());
    }

    private static JsonNode Source(EntryOrigin origin)
    {
        var source = new JsonObject { ["from"] = origin.From, ["root"] = origin.Root };
        if (origin.Role is { } role)
        {
            source["role"] = role;
        }

        return source;
    }
}
